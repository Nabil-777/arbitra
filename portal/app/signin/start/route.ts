import { signIn } from "@/auth";
import { safeCallback } from "@/lib/callback";

/**
 * Starts the Keycloak login from a plain form POST. A server action would let the client
 * router soft-navigate to the redirect, which breaks once Keycloak shares the portal's origin
 * (the one-container demo serves it under /auth).
 */
export async function POST(req: Request) {
  const form = await req.formData();
  await signIn("keycloak", { redirectTo: safeCallback(form.get("callbackUrl")) });
}
