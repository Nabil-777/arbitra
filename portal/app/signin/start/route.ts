import { signIn } from "@/auth";
import { safeCallback } from "@/lib/callback";
import { getLocale } from "@/lib/locale.server";

/**
 * Starts the Keycloak login from a plain form POST. A server action would let the client
 * router soft-navigate to the redirect, which breaks once Keycloak shares the portal's origin
 * (the one-container demo serves it under /auth).
 */
export async function POST(req: Request) {
  const [form, locale] = await Promise.all([req.formData(), getLocale()]);
  await signIn("keycloak", { redirectTo: safeCallback(form.get("callbackUrl")) }, { ui_locales: locale });
}
