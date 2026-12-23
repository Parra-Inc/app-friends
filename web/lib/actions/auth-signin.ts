"use server";

import { signIn } from "@/auth";
import { safeCallbackUrl } from "@/lib/auth/callback-url";

export async function emailSignIn(callbackUrl: string, formData: FormData) {
  const email = String(formData.get("email") || "").trim();
  if (!email) return;
  await signIn("nodemailer", { email, redirectTo: safeCallbackUrl(callbackUrl) });
}

export async function providerSignIn(provider: string, callbackUrl: string) {
  await signIn(provider, { redirectTo: safeCallbackUrl(callbackUrl) });
}
