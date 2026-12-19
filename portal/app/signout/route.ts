import { NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { auth, keycloakLogoutUrl, signOut } from "@/auth";

/** Ends the portal session, then the Keycloak one. Plain POST for the same reason as /signin/start. */
export async function POST(req: Request) {
  const session = await auth();
  // id_token lives in the encrypted JWT; read it before the cookie is cleared.
  const jwt = await getToken({ req, secret: process.env.AUTH_SECRET!, secureCookie: process.env.AUTH_URL?.startsWith("https://") });
  await signOut({ redirect: false });
  const signInUrl = new URL("/signin", process.env.AUTH_URL ?? req.url).toString();
  const target = session ? keycloakLogoutUrl(jwt?.idToken as string | undefined, signInUrl) : signInUrl;
  return NextResponse.redirect(target, 303);
}
