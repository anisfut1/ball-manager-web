"use client";

import type { ReactNode } from "react";
import { ArrowLeft, Hourglass, Send } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";

/** Pastille de confirmation : coche dans un halo, apparition douce. */
function StatusMark({ tone, children }: { tone: "success" | "info"; children: ReactNode }) {
  return (
    <span className={cn("licensed-pop relative inline-flex size-14 items-center justify-center rounded-full", tone === "success" ? "bg-success-soft text-success" : "bg-info-soft text-info")}>
      <span aria-hidden className={cn("absolute inset-0 rounded-full", tone === "success" ? "licensed-ring-success" : "licensed-ring-info")} />
      {children}
    </span>
  );
}

function Panel({ mark, title, children, onBack, backLabel }: { mark: ReactNode; title: string; children: ReactNode; onBack: () => void; backLabel: string }) {
  return (
    <div role="status" aria-live="polite" className="licensed-rise flex flex-col items-center gap-4 text-center">
      {mark}
      <div className="text-reflow flex flex-col gap-2">
        <h2 className="text-2xl font-medium text-foreground">{title}</h2>
        {children}
      </div>
      <Button variant="ghost" size="sm" icon={<ArrowLeft />} onClick={onBack}>
        {backLabel}
      </Button>
    </div>
  );
}

/** « Je ne me trouve pas » : demande partie chez les administrateurs du club. */
export function LicensedRequestSent({ email, clubName, onBack }: { email: string; clubName: string; onBack: () => void }) {
  return (
    <Panel
      mark={
        <StatusMark tone="success">
          <Send aria-hidden className="size-6" />
        </StatusMark>
      }
      title="Demande envoyée"
      onBack={onBack}
      backLabel="Revenir à la recherche"
    >
      <p className="text-[15px] leading-relaxed text-muted">
        L&apos;administrateur de {clubName} va vérifier ta fiche et te répondre à <span className="font-medium text-foreground">{email}</span>.
      </p>
    </Panel>
  );
}

/** Compte : rattachement en attente de l'administrateur du club (adresse inconnue de la fiche). */
export function LicensedAccountPending({ firstName, clubName, onBack }: { firstName: string; clubName: string; onBack: () => void }) {
  return (
    <Panel
      mark={
        <StatusMark tone="info">
          <Hourglass aria-hidden className="size-6" />
        </StatusMark>
      }
      title="Demande transmise au club"
      onBack={onBack}
      backLabel="Revenir à la recherche"
    >
      <p className="text-[15px] leading-relaxed text-muted">
        Ton compte est créé. Pour protéger le profil de {firstName}, un administrateur de {clubName} valide le rattachement. Tu y auras accès dès qu&apos;il accepte, en te reconnectant avec ton email et ton mot de passe.
      </p>
    </Panel>
  );
}
