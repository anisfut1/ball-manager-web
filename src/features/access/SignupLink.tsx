"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { FormMessage } from "@/components/ui/Field";

/**
 * Le lien d'inscription (retour du club, 2026-09-29 : « je vais envoyer le lien à tout le monde »). Un seul pour tout le
 * club, sans jeton : chacun cherche son nom, puis crée son compte. Copie refusée : le lien entier s'écrit, à recopier.
 */
export function SignupLink({ clubSlug }: { clubSlug: string }) {
  const [copied, setCopied] = useState(false);
  const [written, setWritten] = useState<string | null>(null);

  async function copy() {
    const link = `${window.location.origin}/public/${clubSlug}/connexion`;
    try {
      await navigator.clipboard.writeText(link);
      setWritten(null);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setWritten(link);
    }
  }

  return (
    <section aria-label="Lien d'inscription" className="surface-card flex flex-col gap-2 p-5 sm:px-6">
      <div className="flex items-center justify-between gap-4">
        <div className="text-reflow min-w-0">
          <h2 className="text-base font-semibold tracking-[-0.02em] text-foreground">Lien d&apos;inscription</h2>
          <p className="text-sm text-muted">Un seul pour tout le club : chacun cherche son nom, puis crée son compte</p>
        </div>
        <Button className="shrink-0" onClick={() => void copy()}>
          <span aria-live="polite">{copied ? "Copié" : "Copier"}</span>
        </Button>
      </div>
      {written ? (
        <FormMessage tone="danger" className="select-all break-all">
          Copie impossible. Recopiez ce lien : {written}
        </FormMessage>
      ) : null}
    </section>
  );
}
