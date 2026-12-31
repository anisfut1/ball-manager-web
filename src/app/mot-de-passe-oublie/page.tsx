import type { Metadata } from "next";
import { PLATFORM_NAME } from "@/config/site";
import { AccountLayout } from "@/features/account/AccountLayout";
import { ForgotPasswordForm } from "@/features/account/ForgotPasswordForm";

export const metadata: Metadata = { title: `Mot de passe oublié · ${PLATFORM_NAME}`, robots: { index: false, follow: false } };

export default function ForgotPasswordPage() {
  return (
    <AccountLayout
      title="Mot de passe oublié"
      lead="On t'envoie un lien pour en choisir un nouveau"
    >
      <ForgotPasswordForm />
    </AccountLayout>
  );
}
