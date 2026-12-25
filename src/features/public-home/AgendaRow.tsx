import Link from "next/link";
import { ArrowRight, Dumbbell, Megaphone, Shirt, Trophy } from "lucide-react";
import { StatusBadge } from "@/components/ui/Badge";
import { TeamLogo } from "@/components/ui/Logo";
import { cn } from "@/components/ui/cn";
import { clubSideLabel, journeeLabel, matchStatusBadge } from "@/features/matches/match-display";
import type { AgendaItem } from "@/features/team-life/agenda";
import { timeOf } from "@/features/team-life/labels";
import type { HomeRelation } from "@/lib/api/publicHome";
import { displayName } from "@/lib/ui/display-name";

const RELATION: Record<HomeRelation, { label: string; tone: "info" | "accent" }> = { COACH: { label: "Tu coaches", tone: "info" }, PLAYER: { label: "Ton équipe", tone: "accent" } };

function describe(item: AgendaItem, clubName: string) {
  if (item.kind === "MATCH") {
    const { match } = item.entry;
    return {
      isMatch: true,
      title: `${clubSideLabel(match, clubName)} contre ${displayName(match.opponentName) || "adversaire à confirmer"}`,
      isHome: match.isHome,
      place: displayName(match.venueLabel) || "Salle à confirmer",
      detail: [journeeLabel(match.journee), match.competitionName].filter(Boolean).join(" · "),
      endsAt: null,
      cancelled: match.status === "cancelled",
      status: matchStatusBadge(match.status),
      relations: item.entry.relations,
    };
  }
  const { event } = item;
  const cancelled = event.status === "cancelled";
  const isMatch = event.kind === "MATCH";
  const team = event.team?.name ?? null;
  // Pour un match, le titre de l'API est le nom de l'adversaire (« Match » s'il est inconnu) ; pour un entraînement, « Entraînement ».
  const opponent = isMatch && event.title !== "Match" ? displayName(event.title) : null;
  return {
    isMatch,
    title: isMatch ? [team ?? "Match", opponent ? `contre ${opponent}` : null].filter(Boolean).join(" ") : team && !event.title.includes(team) ? `${event.title} ${team}` : event.title,
    isHome: event.isHome,
    place: event.location,
    detail: cancelled && event.cancelReason ? `Motif : ${event.cancelReason}` : "",
    endsAt: event.endsAt,
    cancelled,
    status: cancelled ? { label: "Annulé", tone: "danger" as const, icon: undefined } : event.status === "postponed" ? { label: "Reporté", tone: "warning" as const, icon: undefined } : null,
    relations: item.relations,
  };
}

/** Un rendez-vous de l'agenda sur une ligne : heure, équipe, lieu, puis ce qui change (annulé, reporté) et le rôle. */
export function AgendaRow({ item, href, clubName, timezone, showRelations }: { item: AgendaItem; href: string | null; clubName: string; timezone: string; showRelations: boolean }) {
  const d = describe(item, clubName);
  const opponent = item.kind === "MATCH" ? item.entry.match : null;
  const content = (
    <>
      <span className="w-11 shrink-0 text-center">
        <span className={cn("type-numeric block text-[15px] font-medium text-foreground", d.cancelled && "line-through")}>{item.at ? timeOf(item.at, timezone) : "–"}</span>
        {d.endsAt ? <span className="type-meta type-numeric block">{timeOf(d.endsAt, timezone)}</span> : null}
      </span>
      {opponent ? (
        <TeamLogo name={opponent.opponentName ?? "?"} src={opponent.opponentLogoUrl} size="sm" />
      ) : (
        <span aria-hidden className={cn("inline-flex size-8 shrink-0 items-center justify-center rounded-[var(--radius-sm)] [&_svg]:size-[18px]", d.isMatch ? "bg-accent-soft text-accent-text" : "bg-info-soft text-info")}>
          {d.isMatch ? <Trophy /> : <Dumbbell />}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className={cn("text-reflow block text-[15px] font-medium leading-snug text-foreground", d.cancelled && "line-through")}>{d.title}</span>
        <span className="text-reflow block text-[13px] text-muted">{[d.isMatch && d.isHome !== null ? (d.isHome ? "Domicile" : "Extérieur") : null, d.place].filter(Boolean).join(" · ")}</span>
        {d.detail ? <span className="text-reflow block text-[13px] text-muted">{d.detail}</span> : null}
        {d.status || (showRelations && d.relations.length) ? (
          <span className="mt-1 flex flex-wrap gap-1.5">
            {d.status ? (
              <StatusBadge size="sm" tone={d.status.tone} icon={d.status.icon}>
                {d.status.label}
              </StatusBadge>
            ) : null}
            {showRelations
              ? d.relations.map((r) => (
                  <StatusBadge key={r} size="sm" tone={RELATION[r].tone} icon={r === "COACH" ? <Megaphone /> : <Shirt />}>
                    {RELATION[r].label}
                  </StatusBadge>
                ))
              : null}
          </span>
        ) : null}
      </span>
      {href ? <ArrowRight aria-hidden strokeWidth={1.5} className="row-chevron mt-1 size-4 shrink-0 text-subtle" /> : null}
    </>
  );
  if (!href) return <div className="flex items-start gap-3 px-4 py-3">{content}</div>;
  return (
    <Link href={href} data-press className="row-link flex items-start gap-3 px-4 py-3 transition-colors duration-[var(--duration-base)] hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/40">
      {content}
    </Link>
  );
}
