"use client";

import type { ReactNode } from "react";
import { Check, Clock3 } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/Button";

/** Fin du parcours : ce qui se passe maintenant, et où aller en attendant. */
function Panel({ icon, title, children, clubSlug, onBack, backLabel, page }: { icon: ReactNode; title: string; children: ReactNode; clubSlug: string; onBack: () => void; backLabel: string; page: boolean }) {
  const Heading = page ? "h1" : "h2";
  return (
    <div role="status" aria-live="polite" className="licensed-rise flex flex-col items-center py-4 text-center">
      <span aria-hidden className="inline-flex size-[84px] items-center justify-center rounded-full bg-surface-raised text-foreground [&_svg]:size-9 [&_svg]:stroke-[1.8]">
        {icon}
      </span>
      <Heading className={page ? "type-title mt-6 text-foreground" : "type-section mt-4 text-foreground"}>{title}</Heading>
      <p className="text-reflow mt-2.5 max-w-[34ch] text-[17px] leading-snug text-muted">{children}</p>
      <div className="mt-8 flex w-full max-w-sm flex-col gap-1.5">
        <ButtonLink href={`/public/${clubSlug}/matchs`} size="lg" className="bg-surface-raised">
          Voir les matchs du club
        </ButtonLink>
        <Button variant="ghost" onClick={onBack}>
          {backLabel}
        </Button>
      </div>
    </div>
  );
}

interface DoneProps {
  clubSlug: string;
  clubName: string;
  onBack: () => void;
  /** Seul à l'écran : porte le titre de la page. */
  page: boolean;
}

/** « Je ne me trouve pas » : demande partie chez les administrateurs du club. */
export function LicensedRequestSent({ email, ...props }: DoneProps & { email: string }) {
  return (
    <Panel icon={<Check />} title="Demande envoyée" backLabel="Revenir à la recherche" {...props}>
      {props.clubName} te répondra à <span className="font-medium text-foreground">{email}</span>
    </Panel>
  );
}

/** Compte : rattachement en attente de l'administrateur du club (adresse inconnue de la fiche). */
export function LicensedAccountPending({ firstName, ...props }: DoneProps & { firstName: string }) {
  return (
    <Panel icon={<Clock3 />} title="Le club doit valider" backLabel="Chercher un autre nom" {...props}>
      Ton compte est prêt. Pour protéger le profil de {firstName}, un administrateur de {props.clubName} confirme ce rattachement. Ton espace s&apos;ouvre dès qu&apos;il accepte, avec ton email et ton mot de passe.
    </Panel>
  );
}
