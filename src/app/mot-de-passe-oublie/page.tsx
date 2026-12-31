import type { Metadata } from "next";
import { PLATFORM_NAME } from "@/config/site";
import { ForgotPasswordForm } from "@/features/account/ForgotPasswordForm";

export const metadata: Metadata = { title: `Mot de passe oublié · ${PLATFORM_NAME}`, robots: { index: false, follow: false } };

export default function ForgotPasswordPage() {
  return <ForgotPasswordForm />;
}
