import NextAuth, { type DefaultSession } from "next-auth";
import type { JWT } from "next-auth/jwt";
import Keycloak from "next-auth/providers/keycloak";

declare module "next-auth" {
  interface Session {
    /** Server-only. Stripped from /api/auth/session before it reaches the browser. */
    accessToken?: string;
    error?: "RefreshFailed";
    user: { roles: string[] } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    accessToken?: string;
    refreshToken?: string;
    idToken?: string;
    expiresAt?: number;
    roles?: string[];
    error?: "RefreshFailed";
  }
}

const issuer = process.env.AUTH_KEYCLOAK_ISSUER!;

function rolesFrom(accessToken: string): string[] {
  try {
    const payload = JSON.parse(Buffer.from(accessToken.split(".")[1], "base64url").toString("utf8"));
    return (payload.realm_access?.roles ?? []).filter((r: string) => r.startsWith("arbitra-"));
  } catch {
    return [];
  }
}

async function refresh(token: JWT): Promise<JWT> {
  const res = await fetch(`${issuer}/protocol/openid-connect/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: token.refreshToken ?? "",
      client_id: process.env.AUTH_KEYCLOAK_ID!,
      client_secret: process.env.AUTH_KEYCLOAK_SECRET!,
    }),
    cache: "no-store",
  });
  if (!res.ok) return { ...token, error: "RefreshFailed" };
  const t = await res.json();
  return {
    ...token,
    accessToken: t.access_token,
    refreshToken: t.refresh_token ?? token.refreshToken,
    idToken: t.id_token ?? token.idToken,
    expiresAt: Math.floor(Date.now() / 1000) + t.expires_in,
    roles: rolesFrom(t.access_token),
    error: undefined,
  };
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [Keycloak({ checks: ["pkce", "state"] })],
  session: { strategy: "jwt", maxAge: 8 * 60 * 60 },
  pages: { signIn: "/signin" },
  callbacks: {
    async jwt({ token, account }) {
      if (account) {
        return {
          ...token,
          accessToken: account.access_token,
          refreshToken: account.refresh_token,
          idToken: account.id_token,
          expiresAt: account.expires_at,
          roles: rolesFrom(account.access_token ?? ""),
        };
      }
      // Refresh 30 s before expiry so an in-flight request never carries a dead token.
      if (token.expiresAt && Date.now() / 1000 < token.expiresAt - 30) return token;
      return refresh(token);
    },
    async session({ session, token }) {
      session.accessToken = token.accessToken;
      session.error = token.error;
      session.user.roles = token.roles ?? [];
      return session;
    },
  },
});

/** Keycloak end-session URL, so signing out of the portal also ends the SSO session. */
export function keycloakLogoutUrl(idToken: string | undefined, redirectTo: string): string {
  const url = new URL(`${issuer}/protocol/openid-connect/logout`);
  url.searchParams.set("post_logout_redirect_uri", redirectTo);
  url.searchParams.set("client_id", process.env.AUTH_KEYCLOAK_ID!);
  if (idToken) url.searchParams.set("id_token_hint", idToken);
  return url.toString();
}
