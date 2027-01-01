"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Check, ChevronDown, ClipboardList, MapPin } from "lucide-react";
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
import { rememberInUrl } from "@/lib/ui/remember-in-url";
import { TABLE_ROLES, TABLE_ROLE_LABELS } from "./role-labels";
import { calledOffLabel, matchesTablesFilter, missingRoles, slotOf, summarizeTables, tablesWeeks, weekFromParam, type TablesFilter, type TablesSummary } from "./table-weeks";

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;
const toggled = (set: ReadonlySet<string>, key: string) => {
  const next = new Set(set);
  if (!next.delete(key)) next.add(key);
  return next;
};
const VIEWS: Record<TablesFilter, string | null> = { all: null, missing: "a-pourvoir", conflicts: "conflits" };
const teamOf = (match: TableAssignmentsForMatchDto) => match.match.teamName ?? "Équipe";

/**
 * Tables de marque, une semaine à la fois (plan 38), pour les deux espaces : seuls les postes d'un match ouvert changent
 * (`renderPosts`). Semaine, vue et équipes sont dans l'adresse. Sans semaine demandée, la première qui a un match ; ce qui
 * est ouvert le reste après une désignation, la liste se relisant derrière.
 */
export function TablesWeeks({
  matches,
  timezone,
  currentSaturday,
  canManage,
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
  /** Match à ouvrir à l'arrivée (notification). */
  focusMatchId?: string | null;
  renderPosts: (match: TableAssignmentsForMatchDto) => ReactNode;
}) {
  const params = useSearchParams();
  const pathname = usePathname();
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
      {focusMatchId && params.get("match") && !focusedWeek ? <Notice tone="info">Le match demandé n&apos;est pas dans ces semaines : cherchez sa date ci-dessous.</Notice> : null}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:gap-4">
        <ChoiceSegments
          label="Matchs affichés"
          value={view}
          onChange={(next) => rememberInUrl({ vue: VIEWS[next] })}
          className={canManage ? "lg:w-[18.5rem]" : "lg:w-[16rem]"}
          items={[{ value: "all", label: "Tous" }, { value: "missing", label: canManage ? "À pourvoir" : "Postes libres" }, ...(canManage ? [{ value: "conflicts" as const, label: "Conflits" }] : [])]}
        />
        <FilterBar label={teamsLabel(teams, chosen)} resetHref={chosen.length ? href({ equipe: null }) : null}>
          {(close) => <TeamPanel key={chosen.join()} teams={teams} matches={all} initial={chosen} close={close} />}
        </FilterBar>
        <JourneePicker
          unit="Semaine"
          className="lg:ml-auto lg:w-[21.5rem] lg:shrink-0"
          options={[...listed].sort(([a], [b]) => a.localeCompare(b)).map(([key, s]) => ({ saturday: key, label: formatWeekendLabel(key), count: s.matchCount, hint: s.matchCount === 0 ? "aucun match" : s.toAssign ? `${s.toAssign} à pourvoir` : "complet", href: weekHref(key), active: key === saturday, isCurrent: key === currentSaturday }))}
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
          <h2 className="mb-2 px-1 text-[15px] font-semibold text-muted">{day.label}</h2>
          <ul className="surface-card divide-y divide-border px-4 sm:px-6">
            {day.matches.map((match) => (
              <MatchRow key={match.match.id} match={match} timezone={timezone} canManage={canManage} open={openMatches.has(match.match.id)} onToggle={() => setOpenMatches((s) => toggled(s, match.match.id))}>
                {renderPosts(match)}
              </MatchRow>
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
  const alert = [summary.toAssign ? `${plural(summary.toAssign, "poste")} à pourvoir` : null, conflicts ? plural(conflicts, "conflit") : null].filter(Boolean).join(", ");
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

function MatchRow({ match, timezone, canManage, open, onToggle, children }: { match: TableAssignmentsForMatchDto; timezone: string; canManage: boolean; open: boolean; onToggle: () => void; children: ReactNode }) {
  const off = calledOffLabel(match);
  const missing = missingRoles(match);
  const conflicts = canManage && !off ? TABLE_ROLES.flatMap((role) => slotOf(match, role) ?? []).filter((slot) => slot.hasConflict) : [];
  const names = TABLE_ROLES.flatMap((role) => slotOf(match, role)?.licencie ?? []).map((p) => `${p.firstName} ${p.lastName}`);
  const venue = displayName(match.match.venueLabel) || "Lieu à confirmer";
  const detail = off
    ? `Aucune table à tenir${names.length ? `. Était prévu : ${names.join(", ")}` : ""}`
    : [conflicts.map((slot) => `${slot.licencie.firstName} : ${slot.conflictReason ?? "conflit"}`).join(", "), missing.length ? `Manque : ${missing.map((role) => TABLE_ROLE_LABELS[role].toLowerCase()).join(", ")}` : ""].filter(Boolean).join(". ") || names.join(", ");
  const bodyId = `postes-${match.match.id}`;
  return (
    <li id={`table-${match.match.id}`} className="scroll-mt-24">
      <button type="button" aria-expanded={open} aria-controls={open ? bodyId : undefined} onClick={onToggle} className="focus-ring flex w-full items-center gap-4 py-4 text-left">
        <span className={cn("type-numeric w-12 shrink-0 text-[17px] font-semibold", off ? "text-subtle line-through" : "text-foreground")}>
          {match.match.matchDatetime ? new Date(match.match.matchDatetime).toLocaleTimeString("fr-FR", { timeZone: timezone, hour: "2-digit", minute: "2-digit" }) : "--:--"}
        </span>
        <span className="text-reflow min-w-0 flex-1">
          <span className={cn("block text-base font-semibold tracking-[-0.02em]", off ? "text-muted line-through" : "text-foreground")}>
            {teamOf(match)} {against(true, match.match.opponentName)}
          </span>
          <span className="block text-sm text-muted">{detail}</span>
        </span>
        <span className="shrink-0">
          {off ? (
            <StatusBadge size="sm" tone={match.match.status === "postponed" ? "warning" : "danger"}>
              {off}
            </StatusBadge>
          ) : conflicts.length ? (
            <StatusBadge size="sm" tone="danger">
              Conflit
            </StatusBadge>
          ) : missing.length ? (
            <StatusBadge size="sm" tone="warning">
              {missing.length}
              <span className="sr-only sm:not-sr-only"> à pourvoir</span>
            </StatusBadge>
          ) : (
            <StatusBadge size="sm" tone="success">
              Complet
            </StatusBadge>
          )}
        </span>
        <ChevronDown aria-hidden className={cn("size-[18px] shrink-0 text-subtle transition-transform duration-150", open && "rotate-180")} />
      </button>
      {open ? (
        <div id={bodyId} className="flex flex-col pb-4">
          <p className="flex items-center gap-1.5 pb-2 text-sm text-muted">
            <MapPin aria-hidden strokeWidth={1.8} className="size-4 shrink-0" />
            {venue}
          </p>
          {children}
        </div>
      ) : null}
    </li>
  );
}
