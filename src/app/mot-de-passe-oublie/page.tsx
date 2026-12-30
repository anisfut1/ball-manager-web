import type { Metadata } from "next";
import { PLATFORM_NAME } from "@/config/site";
import { AccountLayout } from "@/features/account/AccountLayout";
import { ForgotPasswordForm } from "@/features/account/ForgotPasswordForm";

export const metadata: Metadata = { title: `Mot de passe oublié · ${PLATFORM_NAME}`, robots: { index: false, follow: false } };

export default function ForgotPasswordPage() {
  return (
    <AccountLayout
      eyebrow="Mot de passe oublié"
      title={
        <>
          Pas de panique
        </>
      }
      lead="Indique ton email : tu reçois un lien pour choisir un nouveau mot de passe."
    >
      <ForgotPasswordForm />
    </AccountLayout>
  );
}
