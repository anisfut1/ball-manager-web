import { ArrowRight, UserPlus } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { dayAndMonth } from "@/lib/links-end";

/** Personne entrée avec un lien personnel : créer son compte avant la fin des liens (date donnée par l'API). */
export function LinkEndNotice({ clubSlug, endsOn }: { clubSlug: string; endsOn: string | null | undefined }) {
  if (!endsOn) return null;
  return (
    <Notice tone="warning" title={`Crée ton compte avant le ${dayAndMonth(endsOn)}`}>
      <span className="flex flex-col gap-3">
        <span>Ton lien personnel s&apos;arrêtera ce jour-là. Avec un compte, tu gardes tout : tes réponses, tes tables, tes enfants.</span>
        <ButtonLink href={`/public/${clubSlug}/compte`} variant="primary" size="sm" icon={<UserPlus />} iconRight={<ArrowRight />} className="self-start">
          Créer mon compte
        </ButtonLink>
      </span>
    </Notice>
  );
}
