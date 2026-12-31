"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, ChevronDown, ClipboardList, MapPin } from "lucide-react";
import { PersonAvatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/Badge";
import { cn } from "@/components/ui/cn";
import { EmptyState } from "@/components/ui/States";
import type { TableAssignmentsForMatchDto } from "@/lib/api/tables";
import { displayName } from "@/lib/ui/display-name";
import { TABLE_ROLES, TABLE_ROLE_LABELS } from "./role-labels";
import { calledOffLabel, matchesTablesFilter, missingRoles, slotOf, summarizeTables, tablesWeeks, type TablesFilter } from "./table-weeks";

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;
const toggled = (set: ReadonlySet<string>, key: string) => {
  const next = new Set(set);
  if (!next.delete(key)) next.add(key);
  return next;
};

/**
 * Tables de marque, une ligne par semaine puis par match (plan 29), pour les
 * deux espaces : seuls les postes d'un match ouvert changent (`renderPosts`).
 * La semaine en cours (ou la première) est ouverte ; ce qui est ouvert le reste après une
 * désignation, la liste se relisant derrière.
 */
export function TablesWeeks({
  matches,
  timezone,
  currentSaturday,
  canManage,
  focusMatchId = null,
  renderPosts,
}: {
  matches: TableAssignmentsForMatchDto[];
  timezone: string;
  /** Samedi de la semaine en cours (« Cette semaine »). */
  currentSaturday: string;
  /** Responsable, coach ou admin : montre les conflits. */
  canManage: boolean;
  /** Match à ouvrir à l'arrivée (notification). */
  focusMatchId?: string | null;
  renderPosts: (match: TableAssignmentsForMatchDto) => ReactNode;
}) {
  const [filter, setFilter] = useState<TablesFilter>("all");
  /** Semaines dont l'état n'est pas celui d'arrivée. */
  const [switched, setSwitched] = useState<ReadonlySet<string>>(new Set());
  const [openMatches, setOpenMatches] = useState<ReadonlySet<string>>(() => new Set(focusMatchId ? [focusMatchId] : []));

  const weeks = tablesWeeks(matches, timezone, currentSaturday);
  const total = summarizeTables(matches);
  const filters: { key: TablesFilter; label: string; count: number | null }[] = [
    { key: "all", label: "Tous", count: null },
    { key: "missing", label: canManage ? "À pourvoir" : "Postes libres", count: total.toAssign },
    ...(canManage ? [{ key: "conflicts" as const, label: "Conflits", count: total.conflictSlots }] : []),
  ];
  const shown = weeks.map((week) => ({ week, days: week.days.map((d) => ({ ...d, matches: d.matches.filter((m) => matchesTablesFilter(m, filter)) })).filter((d) => d.matches.length > 0) })).filter(({ days }) => days.length > 0);

  // Semaines passées : la plus récente d'abord ouverte ; sinon la première.
  const landing = shown.at(-1)?.week.saturday ?? "";
  const landingWeek = landing < currentSaturday ? landing : shown[0]?.week.saturday;

  // La ligne du match demandé, une seule fois : la relecture après une désignation ne doit pas déplacer la page.
  const focused = useRef(false);
  useEffect(() => {
    if (focused.current || !focusMatchId) return;
    const row = document.getElementById(`table-${focusMatchId}`);
    if (!row) return;
    focused.current = true;
    row.scrollIntoView({ block: "center" });
  }, [focusMatchId, matches]);

  if (weeks.length === 0) return <EmptyState icon={<ClipboardList />} title="Aucun match à domicile sur cette période" description="Les matchs apparaissent ici dès qu'ils sont publiés par la FFBB" />;

  return (
    <div className="flex flex-col gap-6">
      <div role="group" aria-label="Filtrer les matchs" className="flex flex-wrap gap-2">
        {filters.map((f) => {
          const active = f.key === filter;
          if (f.count === 0 && !active) return null;
          return (
            <button
              key={f.key}
              type="button"
              aria-pressed={active}
              onClick={() => {
                setFilter(f.key);
                setSwitched(new Set());
              }}
              className={cn("focus-ring inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-[15px] font-semibold tracking-[-0.01em] transition-colors md:min-h-10", active ? "bg-foreground text-white" : "bg-surface-raised text-foreground hover:bg-surface-hover")}
            >
              {f.label}
              {f.count === null ? null : <span className={cn("type-numeric", active ? "opacity-80" : "text-muted")}>{f.count}</span>}
            </button>
          );
        })}
      </div>

      {shown.length === 0 ? <EmptyState compact icon={<Check />} title={filter === "conflicts" ? "Plus aucun conflit" : "Toutes les tables sont complètes"} action={<Button onClick={() => setFilter("all")}>Tout afficher</Button>} /> : null}

      {shown.map(({ week, days }) => {
        // Filtrée, chaque semaine montre directement ce qui est cherché.
        const openByDefault = week.saturday === landingWeek || filter !== "all" || week.matches.some((m) => m.match.id === focusMatchId);
        const open = openByDefault !== switched.has(week.saturday);
        const summary = summarizeTables(week.matches);
        const bodyId = `semaine-${week.saturday}`;
        return (
          <section key={week.saturday} aria-label={week.title} className="flex flex-col gap-3">
            <h2>
              <button type="button" aria-expanded={open} aria-controls={open ? bodyId : undefined} onClick={() => setSwitched((s) => toggled(s, week.saturday))} className={cn("focus-ring flex min-h-16 w-full items-center gap-3 rounded-[var(--radius-lg)] text-left transition-colors", open ? "px-1 py-1" : "bg-surface-raised px-4 py-3.5 hover:bg-surface-hover sm:px-5")}>
                {/* Téléphone : les pastilles passent sous le titre, jamais à côté d'un texte écrasé. */}
                <span className="flex min-w-0 flex-1 flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                  <span className="min-w-0">
                    <span className={cn("block text-foreground", open ? "type-section" : "type-card")}>{week.title}</span>
                    <span className="type-meta block font-normal">
                      {plural(summary.matchCount, "match")}
                      {summary.totalSlots ? ` · ${plural(summary.assignedSlots, "poste")} rempli${summary.assignedSlots > 1 ? "s" : ""} sur ${summary.totalSlots}` : ""}
                    </span>
                  </span>
                  <span className="flex flex-wrap gap-1.5">
                    {canManage && summary.conflictSlots ? (
                      <StatusBadge size="sm" tone="danger">
                        {plural(summary.conflictSlots, "conflit")}
                      </StatusBadge>
                    ) : null}
                    {summary.totalSlots ? <PostsBadge missing={summary.toAssign} /> : null}
                  </span>
                </span>
                <Chevron open={open} />
              </button>
            </h2>
            {open ? (
              <div id={bodyId} className="flex flex-col gap-4">
                {days.map((day) => (
                  <div key={day.label}>
                    <h3 className="mb-2 px-1 text-[15px] font-semibold text-muted">{day.label}</h3>
                    <ul className="surface-card divide-y divide-border px-4 sm:px-5">
                      {day.matches.map((match) => (
                        <MatchRow key={match.match.id} match={match} timezone={timezone} canManage={canManage} open={openMatches.has(match.match.id)} onToggle={() => setOpenMatches((s) => toggled(s, match.match.id))}>
                          {renderPosts(match)}
                        </MatchRow>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}

function Chevron({ open }: { open: boolean }) {
  return <ChevronDown aria-hidden className={cn("size-4 shrink-0 text-subtle transition-transform duration-150", open && "rotate-180")} />;
}

function PostsBadge({ missing }: { missing: number }) {
  return missing ? (
    <StatusBadge size="sm" tone="warning">
      {missing} à pourvoir
    </StatusBadge>
  ) : (
    <StatusBadge size="sm" tone="success">
      Complet
    </StatusBadge>
  );
}

function MatchRow({ match, timezone, canManage, open, onToggle, children }: { match: TableAssignmentsForMatchDto; timezone: string; canManage: boolean; open: boolean; onToggle: () => void; children: ReactNode }) {
  const off = calledOffLabel(match);
  const missing = missingRoles(match);
  const people = TABLE_ROLES.flatMap((role) => slotOf(match, role)?.licencie ?? []);
  const names = people.map((p) => `${p.firstName} ${p.lastName}`);
  const venue = displayName(match.match.venueLabel) || "Lieu à confirmer";
  const detail = off ? `Aucune table à tenir${names.length ? `. Était prévu : ${names.join(", ")}` : ""}` : missing.length ? `Manque : ${missing.map((role) => TABLE_ROLE_LABELS[role].toLowerCase()).join(", ")}` : venue;
  const bodyId = `postes-${match.match.id}`;
  return (
    <li id={`table-${match.match.id}`} className="scroll-mt-24">
      <button type="button" aria-expanded={open} aria-controls={open ? bodyId : undefined} onClick={onToggle} className="focus-ring flex w-full flex-wrap items-center gap-x-3 gap-y-0.5 py-3.5 text-left">
        <span className={cn("type-numeric w-12 shrink-0 text-[17px]", off ? "text-subtle line-through" : "text-foreground")}>
          {match.match.matchDatetime ? new Date(match.match.matchDatetime).toLocaleTimeString("fr-FR", { timeZone: timezone, hour: "2-digit", minute: "2-digit" }) : "--:--"}
        </span>
        <span className={cn("min-w-0 flex-1 text-[15px] font-semibold", off ? "text-muted line-through" : "text-foreground")}>
          {match.match.teamName ?? "Équipe"} <span className="font-normal text-muted">contre {displayName(match.match.opponentName) || "adversaire à confirmer"}</span>
        </span>
        <span aria-hidden className="hidden -space-x-2 sm:flex">
          {people.map((p) => (
            <span key={p.id} className="rounded-full ring-2 ring-surface-raised">
              <PersonAvatar size="sm" name={`${p.firstName} ${p.lastName}`} src={p.photoUrl} />
            </span>
          ))}
        </span>
        {off ? (
          <StatusBadge size="sm" tone={match.match.status === "postponed" ? "warning" : "danger"}>
            {off}
          </StatusBadge>
        ) : canManage && match.hasConflict ? (
          <StatusBadge size="sm" tone="danger">
            Conflit
          </StatusBadge>
        ) : (
          <PostsBadge missing={missing.length} />
        )}
        <Chevron open={open} />
        <span className="basis-full pl-[60px] text-[13px] text-muted">{detail}</span>
      </button>
      {open ? (
        <div id={bodyId} className="flex flex-col gap-2.5 pb-4">
          <p className="type-meta flex items-center gap-1">
            <MapPin aria-hidden className="size-3.5 shrink-0 text-subtle" />
            {venue}
          </p>
          {children}
        </div>
      ) : null}
    </li>
  );
}
