import type { ReactNode } from "react";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import type { DerogationStatusDto, MatchDetailsDto } from "@/lib/api/matches";
import { displayName } from "@/lib/ui/display-name";
import { derogationTitle } from "@/features/admin/derogation-groups";
import { DerogationCard } from "../DerogationCard";
import { clubSideLabel } from "../match-display";
import { MATCH_TABS, type MatchSection, type MatchTab } from "./labels";
import { CompositionPanel, InformationsPanel, OfficialsPanel, StatsPanel } from "./Panels";
import { Scoreboard, type ScoreboardTeam } from "./Scoreboard";
import { ScrollToSection } from "./ScrollToSection";

/**
 * Fiche match partagée entre l'espace club et la vue publique, en trois vues (plan 38) : Infos, Équipes, Stats. Les
 * officiels et la feuille e-Marque sont en bas d'Infos.
 */
export function MatchDetailView({
  match,
  derogation,
  tab,
  section = null,
  basePath,
  club,
  derogationClubId,
  mode,
  isAdmin,
  playerBasePath,
  showDerogation = false,
  derogationRequest = null,
  personal,
  staff,
  emarque,
}: {
  match: MatchDetailsDto;
  derogation: DerogationStatusDto | null;
  tab: MatchTab;
  /** Bloc d'Infos demandé par une ancienne adresse. */
  section?: MatchSection | null;
  basePath: string;
  club: { name: string; logoUrl: string | null };
  /** Identifiant transmis à DerogationCard (clubId côté club, slug côté public — inchangé). */
  derogationClubId: string;
  /** `public` : `isAdmin` ignoré, jamais d'action. */
  mode: "club" | "public";
  isAdmin: boolean;
  /** Bloc dérogation affiché uniquement aux admins (club_admin / platform_admin), jamais en public. */
  showDerogation?: boolean;
  playerBasePath?: string;
  /** Bloc « Demande de dérogation » interne (coach → coordinateur), rendu par la page club. */
  derogationRequest?: ReactNode;
  /** Ce qui attend la personne (convocation, disponibilité) : en premier dans Infos. */
  personal?: ReactNode;
  /** Outils du coach et du club pour ce match : après les informations. */
  staff?: ReactNode;
  /** Bloc e-Marque, chargé à part par la page (`EmarqueSection`). */
  emarque: ReactNode;
}) {
  const admin = mode === "club" && isAdmin;
  // match.teamName vient de teams.name (via team_id) — souvent null en
  // pratique (constaté en production le 2026-09-24 : team_id absent sur
  // tout l'historique synchronisé avant l'introduction des équipes) : se
  // rabattre sur le nom du club plutôt qu'un "Équipe" générique.
  const ours: ScoreboardTeam = { name: clubSideLabel(match, club.name), logoName: club.name, logoUrl: club.logoUrl, isClub: true };
  const theirs: ScoreboardTeam = { name: displayName(match.opponentName) || "?", logoName: match.opponentName ?? "?", logoUrl: match.opponentLogoUrl, isClub: false };
  const [home, away] = match.isHome ? [ours, theirs] : [theirs, ours];
  const requests = mode === "club" && (showDerogation || derogationRequest);

  return (
    <div className="flex flex-col gap-7">
      <Scoreboard match={match} home={home} away={away} />

      <SegmentedControl label="Vues de la fiche match" className="w-full sm:mx-auto sm:w-[26rem]" items={MATCH_TABS.map((t) => ({ href: `${basePath}/${match.id}?tab=${t.value}`, label: t.label, active: tab === t.value }))} />

      <div className="[animation:rise-in_var(--duration-slow)_var(--ease-out)]" key={tab}>
        {tab === "informations" ? (
          <div className="flex flex-col gap-6">
            {personal}
            <div className={requests ? "grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]" : undefined}>
              <InformationsPanel match={match} home={home} away={away} />
              {requests ? (
                <div className="flex min-w-0 flex-col gap-4">
                  {derogationRequest}
                  {showDerogation ? <DerogationCard clubId={derogationClubId} matchId={match.id} matchDatetime={match.matchDatetime} title={derogationTitle(match)} derogation={derogation} isAdmin={admin} /> : null}
                </div>
              ) : null}
            </div>
            {staff}
            <section id="officiels" aria-label="Officiels" className="scroll-mt-3">
              <OfficialsPanel match={match} />
            </section>
            <section id="emarque" aria-label="Feuille e-Marque" className="scroll-mt-3">
              {emarque}
            </section>
            {section ? <ScrollToSection id={section} /> : null}
          </div>
        ) : null}
        {tab === "composition" ? <CompositionPanel match={match} home={home} away={away} /> : null}
        {tab === "statistiques" ? <StatsPanel match={match} home={home} away={away} playerBasePath={playerBasePath} /> : null}
      </div>
    </div>
  );
}
