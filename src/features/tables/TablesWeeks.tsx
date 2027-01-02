"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Check, ChevronDown, ClipboardList, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ChoiceSegments } from "@/components/ui/ChoiceSegments";
import { FilterBar } from "@/components/ui/FilterBar";
import { StatusBadge } from "@/components/ui/Badge";
import { cn } from "@/components/ui/cn";
import { Notice } from "@/components/ui/Notice";
import { EmptyState } from "@/components/ui/States";
import { JourneePicker } from "@/features/matches/JourneePicker";
import { TeamGrid } from "@/features/teams/TeamGrid";
import { teamsLabel } from "@/features/teams/team-groups";
import type { TableAssignmentsForMatchDto } from "@/lib/api/tables";
import { addDaysToDateString, formatWeekendLabel } from "@/lib/timezone";
import { against } from "@/lib/ui/against";
import { displayName } from "@/lib/ui/display-name";
import { useSay } from "@/lib/ui/tone";
import { rememberInUrl } from "@/lib/ui/remember-in-url";
import { FaceStack } from "./PostTiles";
import { TABLE_ROLES } from "./role-labels";
import { calledOffLabel, conflictSlots, matchesTablesFilter, missingRoles, slotOf, summarizeTables, tablesWeeks, weekFromParam, type TablesFilter, type TablesSummary } from "./table-weeks";

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;
const toggled = (set: ReadonlySet<string>, key: string) => {
  const next = new Set(set);
  if (!next.delete(key)) next.add(key);
  return next;
};
const VIEWS: Record<TablesFilter, string | null> = { all: null, missing: "a-pourvoir", conflicts: "conflits" };
const teamOf = (match: TableAssignmentsForMatchDto) => match.match.teamName ?? "Équipe";

/**
 * Tables de marque, une semaine à la fois (plans 38 et 42), pour les deux espaces : une carte par match, ses quatre postes
 * sans rien ouvrir (`renderPosts`). Un match complet tient sur une ligne. Semaine, vue et équipes sont dans l'adresse. Sans semaine demandée, la première qui a un match ; ce qui
 * est ouvert le reste après une désignation, la liste se relisant derrière.
 */
export function TablesWeeks({
  matches,
  timezone,
  currentSaturday,
  canManage,
  meId = null,
  focusMatchId = null,
  renderPosts,
}: {
  /** Plusieurs semaines : celle qu'on regarde, et les autres pour le sélecteur. */
  matches: TableAssignmentsForMatchDto[];
  timezone: string;
  /** Samedi de la semaine en cours. */
  currentSaturday: string;
  /** Responsable, coach ou admin : montre les conflits. */
  canManage: boolean;
  /** Personne affichée : un match où elle tient un poste reste ouvert, même complet. */
  meId?: string | null;
  /** Match à ouvrir à l'arrivée (notification). */
  focusMatchId?: string | null;
  renderPosts: (match: TableAssignmentsForMatchDto) => ReactNode;
}) {
  const params = useSearchParams();
  const pathname = usePathname();
  const say = useSay();
  const [openMatches, setOpenMatches] = useState<ReadonlySet<string>>(() => new Set(focusMatchId ? [focusMatchId] : []));

  const weeks = tablesWeeks(matches, timezone);
  const focusedWeek = weeks.find((week) => week.matches.some((m) => m.match.id === focusMatchId))?.saturday;
  const saturday = weekFromParam(params.get("weekend"), timezone) ?? focusedWeek ?? weeks.find((week) => week.saturday >= currentSaturday)?.saturday ?? currentSaturday;
  const week = weeks.find((w) => w.saturday === saturday);
  const all = week?.matches ?? [];

  const view: TablesFilter = params.get("vue") === "a-pourvoir" ? "missing" : canManage && params.get("vue") === "conflits" ? "conflicts" : "all";
  const asked = (params.get("equipe") ?? "").split(",").filter(Boolean);
  // Une équipe choisie reste choisie, même si elle ne joue dans aucune des semaines lues.
  const teams = [...new Set([...matches.map(teamOf), ...asked])].map((name) => ({ id: name, label: name }));
  const chosen = asked;
  const ofTeam = (match: TableAssignmentsForMatchDto) => chosen.length === 0 || chosen.includes(teamOf(match));
  const shown = (week?.days ?? []).map((day) => ({ ...day, matches: day.matches.filter((m) => ofTeam(m) && matchesTablesFilter(m, view)) })).filter((day) => day.matches.length > 0);

  /** Même page, une autre semaine ou sans filtre ; le match d'une notification ne suit pas. */
  const href = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries({ match: null, semaines: null, ...changes })) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    return `${pathname}${next.size ? `?${next}` : ""}`;
  };
  // Toujours écrite : sans semaine, la page choisit la première qui a un match, pas forcément celle en cours.
  const weekHref = (target: string) => href({ weekend: target });

  // La ligne du match demandé, une seule fois : la relecture après une désignation ne doit pas déplacer la page.
  const focused = useRef(false);
  useEffect(() => {
    if (focused.current || !focusMatchId) return;
    const row = document.getElementById(`table-${focusMatchId}`);
    if (!row) return;
    focused.current = true;
    row.scrollIntoView({ block: "center" });
  }, [focusMatchId, matches]);

  const listed = new Map(weeks.map((w) => [w.saturday, summarizeTables(w.matches.filter(ofTeam))]));
  if (!listed.has(saturday)) listed.set(saturday, summarizeTables([]));
  const before = [...listed.keys()].filter((key) => key < saturday).sort();
  const after = [...listed.keys()].filter((key) => key > saturday).sort();
  const summary = listed.get(saturday)!;

  return (
    <div className="flex flex-col gap-5">
      {focusMatchId && params.get("match") && !focusedWeek ? <Notice tone="info">Le match demandé n&apos;est pas dans ces semaines : {say("cherche sa date ci-dessous.", "cherchez sa date ci-dessous.")}</Notice> : null}
      <div className="flex flex-col gap-3 @2xl:flex-row @2xl:flex-wrap @2xl:items-start @2xl:gap-4">
        <div className="relative flex items-center gap-2">
          <ChoiceSegments
            label="Matchs affichés"
            value={view}
            onChange={(next) => rememberInUrl({ vue: VIEWS[next] })}
            className={canManage ? "@2xl:w-[17.5rem]" : "@2xl:w-[15rem]"}
            items={[{ value: "all", label: "Tous" }, { value: "missing", label: canManage ? "À pourvoir" : "Postes libres" }, ...(canManage ? [{ value: "conflicts" as const, label: "Conflits" }] : [])]}
          />
          <FilterBar round label={teamsLabel(teams, chosen)} resetHref={chosen.length ? href({ equipe: null }) : null}>
            {(close) => <TeamPanel key={chosen.join()} teams={teams} matches={all} initial={chosen} close={close} />}
          </FilterBar>
        </div>
        {chosen.length ? (
          <Link href={href({ equipe: null })} scroll={false} aria-label={`Enlever le filtre ${teamsLabel(teams, chosen)}`} className="inline-flex min-h-11 w-fit max-w-full items-center gap-2 rounded-full bg-foreground pl-4 pr-3 text-sm font-semibold text-surface-raised @2xl:order-last">
            <span className="text-reflow">{teamsLabel(teams, chosen)}</span>
            <X aria-hidden className="size-4 shrink-0" />
          </Link>
        ) : null}
        <JourneePicker
          unit="Semaine"
          className="@2xl:ml-auto @2xl:w-[21.5rem] @2xl:shrink-0"
          options={[...listed].sort(([a], [b]) => a.localeCompare(b)).map(([key, s]) => ({ saturday: key, label: formatWeekendLabel(key), count: s.matchCount, hint: s.matchCount === 0 ? "aucun match" : s.toAssign ? (canManage ? `${s.toAssign} à pourvoir` : plural(s.toAssign, "libre")) : "complet", href: weekHref(key), active: key === saturday, isCurrent: key === currentSaturday }))}
          prevHref={weekHref(before.at(-1) ?? addDaysToDateString(saturday, -7))}
          nextHref={weekHref(after[0] ?? addDaysToDateString(saturday, 7))}
          currentHref={saturday === currentSaturday ? null : weekHref(currentSaturday)}
          summary={<WeekSummary summary={summary} canManage={canManage} />}
        />
      </div>

      {all.length === 0 ? (
        <EmptyState compact icon={<ClipboardList />} title="Aucun match à domicile cette semaine-là" description="Les matchs apparaissent dès que la FFBB les publie." />
      ) : shown.length === 0 ? (
        <EmptyState
          compact
          icon={<Check />}
          title={!all.some(ofTeam) ? (chosen.length > 1 ? "Aucun match de ces équipes cette semaine-là" : "Aucun match de cette équipe cette semaine-là") : view === "conflicts" ? "Aucun conflit" : chosen.length ? "Leurs tables sont complètes" : "Toutes les tables sont complètes"}
          action={<Button onClick={() => rememberInUrl({ vue: null, equipe: null })}>Tout afficher</Button>}
        />
      ) : null}

      {shown.map((day) => (
        <section key={day.label} aria-label={day.label}>
          <h2 className="mb-2 px-1 text-[17px] font-semibold tracking-[-0.02em] text-foreground">{day.label}</h2>
          <ul className="flex flex-col gap-3">
            {day.matches.map((match) => (
              <MatchCard key={match.match.id} match={match} timezone={timezone} meId={meId} open={openMatches.has(match.match.id)} onToggle={() => setOpenMatches((s) => toggled(s, match.match.id))}>
                {renderPosts(match)}
              </MatchCard>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** « 8 postes à pourvoir, 1 conflit », sous les dates. */
function WeekSummary({ summary, canManage }: { summary: TablesSummary; canManage: boolean }) {
  const conflicts = canManage ? summary.conflictSlots : 0;
  const alert = [summary.toAssign ? (canManage ? `${plural(summary.toAssign, "poste")} à pourvoir` : `${plural(summary.toAssign, "poste")} libre${summary.toAssign > 1 ? "s" : ""}`) : null, conflicts ? plural(conflicts, "conflit") : null].filter(Boolean).join(", ");
  const calm = summary.matchCount === 0 ? "Aucun match" : summary.totalSlots ? `${plural(summary.assignedSlots, "poste")}, complet` : plural(summary.matchCount, "match");
  return <span className={cn("text-sm", alert ? "font-medium text-warning" : "text-muted")}>{alert || calm}</span>;
}

function TeamPanel({ teams, matches, initial, close }: { teams: { id: string; label: string }[]; matches: TableAssignmentsForMatchDto[]; initial: string[]; close: () => void }) {
  const [selected, setSelected] = useState(initial);
  const count = (names: readonly string[]) => matches.filter((m) => names.includes(teamOf(m))).length;
  const total = selected.length ? count(selected) : matches.length;
  return (
    <div className="flex flex-col gap-5">
      <TeamGrid
        teams={teams.map((team) => ({ ...team, hint: count([team.id]) ? plural(count([team.id]), "match") : "aucun", empty: count([team.id]) === 0 }))}
        selected={selected}
        onToggle={(id) => setSelected((ids) => (ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id]))}
      />
      <Button
        variant="primary"
        size="lg"
        className="sticky bottom-0 w-full"
        onClick={() => {
          close();
          rememberInUrl({ equipe: selected.join(",") || null });
        }}
      >
        {total === 0 ? "Voir (aucun match)" : `Voir ${plural(total, "match")}`}
      </Button>
    </div>
  );
}

/**
 * Un match, une carte : l'heure, l'affiche, le gymnase, puis les quatre postes. Complet (et la personne n'y est pas), il
 * tient sur une ligne avec ses visages ; un toucher l'ouvre. Large : l'affiche à gauche, les postes à droite.
 */
function MatchCard({ match, timezone, meId, open, onToggle, children }: { match: TableAssignmentsForMatchDto; timezone: string; meId: string | null; open: boolean; onToggle: () => void; children: ReactNode }) {
  const off = calledOffLabel(match);
  const people = TABLE_ROLES.flatMap((role) => slotOf(match, role)?.licencie ?? []);
  const folds = !off && missingRoles(match).length === 0 && conflictSlots(match).length === 0 && !people.some((p) => p.id === meId);
  const bodyId = `postes-${match.match.id}`;
  const head = (
    <>
      <span className={cn("type-numeric w-12 shrink-0 text-[17px] font-semibold leading-snug", off ? "text-subtle line-through" : "text-foreground")}>
        {match.match.matchDatetime ? new Date(match.match.matchDatetime).toLocaleTimeString("fr-FR", { timeZone: timezone, hour: "2-digit", minute: "2-digit" }) : "--:--"}
      </span>
      <span className="text-reflow min-w-0 flex-[1_1_8.25rem]">
        <span className={cn("block text-base font-semibold leading-snug tracking-[-0.02em]", off ? "text-muted line-through" : "text-foreground")}>
          {teamOf(match)} {against(true, match.match.opponentName)}
        </span>
        {folds && !open ? <span className="block text-sm font-medium text-success">Complet</span> : <span className="block text-sm text-muted">{displayName(match.match.venueLabel) || "Lieu à confirmer"}</span>}
        {off ? <span className="block text-sm text-muted">{`Aucune table à tenir${people.length ? `. Était prévu : ${people.map((p) => `${p.firstName} ${p.lastName}`).join(", ")}` : ""}`}</span> : null}
      </span>
    </>
  );
  return (
    <li id={`table-${match.match.id}`} className="surface-card flex scroll-mt-24 flex-col gap-3 p-4 sm:px-5 @2xl:flex-row @2xl:items-center @2xl:gap-6">
      {folds ? (
        <button type="button" aria-expanded={open} aria-controls={open ? bodyId : undefined} onClick={onToggle} className={cn("-m-2 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-[var(--radius-md)] p-2 text-left", "@2xl:flex-1")}>
          {head}
          {open ? <ChevronDown aria-hidden className="size-[18px] shrink-0 rotate-180 text-subtle" /> : <FaceStack people={people} />}
          {open ? null : <span className="sr-only">{people.map((p) => p.firstName).join(", ")}</span>}
        </button>
      ) : (
        <div className="flex items-start gap-3 @2xl:flex-1">
          {head}
          {off ? (
            <StatusBadge size="sm" tone={match.match.status === "postponed" ? "warning" : "danger"}>
              {off}
            </StatusBadge>
          ) : null}
        </div>
      )}
      {!folds || open ? (
        <div id={bodyId} className="flex flex-col gap-2 empty:hidden @2xl:w-[23rem] @2xl:shrink-0">
          {children}
        </div>
      ) : null}
    </li>
  );
}
