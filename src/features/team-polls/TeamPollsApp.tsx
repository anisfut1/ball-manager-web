"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Vote } from "lucide-react";
import { publicTeamPolls, type TeamPollSummaryDto } from "@/lib/api/polls";
import { Button, ButtonLink } from "@/components/ui/Button";
import { PageHeader, SectionHeader } from "@/components/ui/PageHeader";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { Toast } from "@/components/ui/Toast";
import { CoachGate } from "./CoachGate";
import { teamPollError } from "./errors";
import { teamPollsHref } from "./model";
import { TeamPollRow } from "./TeamPollRow";

/** Tous les sondages des équipes gérées par les personnes de l'appareil. */
export function TeamPollsApp({ clubSlug, timezone, deleted }: { clubSlug: string; timezone: string; deleted: boolean }) {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        back={{ href: `/public/${clubSlug}/accueil`, label: "Accueil" }}
        title="Sondages"
        description="Les questions posées à tes équipes et leurs réponses"
      />
      <CoachGate clubSlug={clubSlug}>{({ tokens }) => <Lists clubSlug={clubSlug} timezone={timezone} tokens={tokens} />}</CoachGate>
      {deleted ? <DeletedToast /> : null}
    </div>
  );
}

function DeletedToast() {
  const [shown, setShown] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setShown(false), 4000);
    return () => clearTimeout(timer);
  }, []);
  return shown ? <Toast message="Sondage supprimé" /> : null;
}

function Lists({ clubSlug, timezone, tokens }: { clubSlug: string; timezone: string; tokens: string[] }) {
  const { polls, error, retry } = useTeamPollList(clubSlug, tokens);
  if (error) return <ErrorState title="Sondages indisponibles" description={error} action={<Button onClick={retry}>Réessayer</Button>} />;
  if (!polls) return <ListSkeleton rows={4} />;
  const create = (
    <ButtonLink href={teamPollsHref(clubSlug, "/nouveau")} variant="primary" icon={<Plus />}>
      Créer un sondage
    </ButtonLink>
  );
  if (polls.length === 0) return <EmptyState icon={<Vote />} title="Aucun sondage pour l'instant" description="Pose une question aux joueurs et aux parents de tes équipes, puis suis leurs réponses ici." action={create} />;
  const open = polls.filter((p) => p.open);
  const closed = polls.filter((p) => !p.open);
  return (
    <>
      <div>{create}</div>
      <Group title={`En cours · ${open.length}`} empty="Aucun sondage en cours." polls={open} clubSlug={clubSlug} timezone={timezone} />
      {closed.length ? <Group title="Terminés depuis moins de 30 jours" polls={closed} clubSlug={clubSlug} timezone={timezone} /> : null}
    </>
  );
}

function Group({ title, empty, polls, clubSlug, timezone }: { title: string; empty?: string; polls: TeamPollSummaryDto[]; clubSlug: string; timezone: string }) {
  return (
    <section aria-label={title} className="flex flex-col gap-3">
      <SectionHeader title={title} />
      {polls.length === 0 ? <p className="type-meta">{empty}</p> : null}
      {polls.length ? (
        <ul className="surface-card divide-y divide-border overflow-hidden">
          {polls.map((p) => (
            <li key={p.id}>
              <TeamPollRow poll={p} clubSlug={clubSlug} timezone={timezone} showTeams />
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

/** Liste des sondages gérés ; partagée avec la page de l'équipe. */
export function useTeamPollList(clubSlug: string, tokens: string[]): { polls: TeamPollSummaryDto[] | null; error: string | null; retry: () => void } {
  const [state, setState] = useState<{ polls: TeamPollSummaryDto[] | null; error: string | null }>({ polls: null, error: null });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    publicTeamPolls.list(clubSlug, tokens).then(
      (polls) => !cancelled && setState({ polls, error: null }),
      (error: unknown) => !cancelled && setState({ polls: null, error: teamPollError(error, "Les sondages n'ont pas pu être chargés.") }),
    );
    return () => {
      cancelled = true;
    };
  }, [clubSlug, tokens, attempt]);
  const retry = useCallback(() => {
    setState({ polls: null, error: null });
    setAttempt((n) => n + 1);
  }, []);
  return { ...state, retry };
}
