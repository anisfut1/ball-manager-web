"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Plus, Vote } from "lucide-react";
import { publicTeamPolls, type TeamPollSummaryDto } from "@/lib/api/polls";
import { Button, ButtonLink } from "@/components/ui/Button";
import { ChoiceSegments } from "@/components/ui/ChoiceSegments";
import { FilterBar } from "@/components/ui/FilterBar";
import { ListHeader } from "@/components/ui/ListHeader";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { Toast } from "@/components/ui/Toast";
import { TeamGrid } from "@/features/teams/TeamGrid";
import { rememberInUrl } from "@/lib/ui/remember-in-url";
import { CoachGate } from "./CoachGate";
import { teamPollError } from "./errors";
import type { ManagedTeam } from "./managed-teams";
import { teamPollsHref } from "./model";
import { TeamPollRow } from "./TeamPollRow";

type View = "open" | "closed";

/** Tous les sondages des équipes gérées par les personnes de l'appareil : vue, équipe, « + », liste (plan 38). */
export function TeamPollsApp({ clubSlug, timezone, deleted }: { clubSlug: string; timezone: string; deleted: boolean }) {
  return (
    <div className="flex flex-col gap-6">
      <ListHeader title="Sondages" description="Demande leur avis à tes équipes" />
      <CoachGate clubSlug={clubSlug}>{({ tokens, teams }) => <Lists clubSlug={clubSlug} timezone={timezone} tokens={tokens} teams={teams} />}</CoachGate>
      {deleted ? <DeletedToast /> : null}
    </div>
  );
}

function DeletedToast() {
  const [shown, setShown] = useState(true);
  useEffect(() => {
    // Rechargée, la page ne doit pas le redire.
    rememberInUrl({ supprime: null });
    const timer = setTimeout(() => setShown(false), 4000);
    return () => clearTimeout(timer);
  }, []);
  return shown ? <Toast message="Sondage supprimé" /> : null;
}

function Lists({ clubSlug, timezone, tokens, teams }: { clubSlug: string; timezone: string; tokens: string[]; teams: ManagedTeam[] }) {
  const { polls, error, retry } = useTeamPollList(clubSlug, tokens);
  // L'adresse fait foi : partageable, et retrouvée au retour d'un sondage.
  const params = useSearchParams();
  const pathname = usePathname();
  const view: View = params.get("vue") === "termines" ? "closed" : "open";
  const asked = params.get("equipe");
  const teamId = teams.some((t) => t.id === asked) ? asked : null;

  if (error) return <ErrorState title="Sondages indisponibles" description={error} action={<Button onClick={retry}>Réessayer</Button>} />;
  if (!polls) return <ListSkeleton rows={4} />;
  const newHref = teamPollsHref(clubSlug, teamId ? `/nouveau?equipe=${teamId}` : "/nouveau");
  if (polls.length === 0) {
    return (
      <EmptyState
        icon={<Vote />}
        title="Aucun sondage pour l'instant"
        description="Pose une question aux joueurs et aux parents de tes équipes, puis suis leurs réponses ici."
        action={
          <ButtonLink href={newHref} variant="primary" icon={<Plus />}>
            Créer un sondage
          </ButtonLink>
        }
      />
    );
  }

  // Next suit `replaceState` : `useSearchParams` change, sans aller-retour au serveur.
  const chooseTeam = (id: string | null) => rememberInUrl({ equipe: id });
  const shown = polls.filter((p) => p.open === (view === "open") && (!teamId || p.teams.some((t) => t.id === teamId)));
  const end = (p: TeamPollSummaryDto) => Date.parse(p.open ? p.closesAt : (p.closedAt ?? p.closesAt));
  shown.sort((a, b) => (view === "open" ? end(a) - end(b) : end(b) - end(a)));
  const team = teams.find((t) => t.id === teamId);
  const add = (
    <ButtonLink href={newHref} variant="primary" className="max-md:size-[50px] max-md:p-0 md:ml-auto" icon={<Plus />}>
      <span className="max-md:sr-only">Créer un sondage</span>
    </ButtonLink>
  );
  return (
    <>
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <ChoiceSegments
          label="Vue"
          value={view}
          onChange={(next) => rememberInUrl({ vue: next === "closed" ? "termines" : null })}
          className="md:w-[17rem]"
          items={[
            { value: "open", label: "En cours" },
            { value: "closed", label: "Terminés" },
          ]}
        />
        <div className="min-w-0 md:flex-1">
          {teams.length > 1 ? (
            <FilterBar label={team?.name ?? "Toutes mes équipes"} resetHref={team ? `${pathname}${view === "closed" ? "?vue=termines" : ""}` : null} add={add}>
              {(close) => (
                <div className="flex flex-col gap-5">
                  <TeamGrid
                    teams={teams.map((t) => ({ id: t.id, label: t.name }))}
                    selected={teamId ? [teamId] : []}
                    onToggle={(id) => {
                      close();
                      chooseTeam(id === teamId ? null : id);
                    }}
                  />
                </div>
              )}
            </FilterBar>
          ) : (
            <div className="flex items-center gap-2">
              <p className="flex h-[50px] min-w-0 flex-1 items-center rounded-full bg-surface-raised px-[18px] text-base font-semibold tracking-[-0.02em] text-foreground md:h-[46px] md:flex-none">{teams[0]?.name}</p>
              {add}
            </div>
          )}
        </div>
      </div>

      {shown.length === 0 ? (
        <EmptyState
          compact
          icon={<Vote />}
          title={view === "open" ? "Aucun sondage en cours" : "Aucun sondage terminé"}
          description={team ? `Rien pour ${team.name}.` : view === "open" ? "Les sondages terminés sont dans l'autre vue." : "Les sondages clos restent ici pendant 30 jours."}
          action={team ? <Button onClick={() => chooseTeam(null)}>Tout afficher</Button> : undefined}
        />
      ) : (
        <ul aria-label={view === "open" ? "Sondages en cours" : "Sondages terminés"} className="flex flex-col gap-3">
          {shown.map((p) => (
            <li key={p.id} className="surface-card overflow-hidden">
              <TeamPollRow poll={p} clubSlug={clubSlug} timezone={timezone} showTeams />
            </li>
          ))}
        </ul>
      )}
      {view === "closed" && shown.length ? <p className="text-center text-sm text-muted">Terminés depuis moins de 30 jours</p> : null}
    </>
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
