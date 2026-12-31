import Link from "next/link";
import { ChevronRight, Dumbbell, Megaphone, Shirt, Trophy } from "lucide-react";
import { StatusBadge } from "@/components/ui/Badge";
import { TeamLogo } from "@/components/ui/Logo";
import { cn } from "@/components/ui/cn";
import { clubSideLabel, journeeLabel, matchStatusBadge } from "@/features/matches/match-display";
import { TimeMark } from "@/features/days/DayList";
import type { AgendaItem } from "@/features/team-life/agenda";
import { timeOf } from "@/features/team-life/labels";
import type { HomeRelation } from "@/lib/api/publicHome";
import { against } from "@/lib/ui/against";
import { displayName } from "@/lib/ui/display-name";

const RELATION: Record<HomeRelation, string> = { COACH: "Tu coaches", PLAYER: "Ton équipe" };

function describe(item: AgendaItem, clubName: string) {
  if (item.kind === "MATCH") {
    const { match } = item.entry;
    return {
      isMatch: true,
      title: `${clubSideLabel(match, clubName)} ${against(match.isHome, match.opponentName)}`,
      isHome: match.isHome,
      place: displayName(match.venueLabel) || "Salle à confirmer",
      detail: [journeeLabel(match.journee), match.competitionName].filter(Boolean).join(" · "),
      endsAt: null,
      calledOff: match.status === "cancelled" || match.status === "postponed",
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
    title: isMatch ? [team ?? "Match", opponent ? against(event.isHome, opponent) : null].filter(Boolean).join(" ") : team && !event.title.includes(team) ? `${event.title} ${team}` : event.title,
    isHome: event.isHome,
    place: event.location,
    detail: cancelled && event.cancelReason ? `Motif : ${event.cancelReason}` : "",
    endsAt: event.endsAt,
    calledOff: cancelled || event.status === "postponed",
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
      <TimeMark start={item.at ? timeOf(item.at, timezone) : "–"} end={d.endsAt ? timeOf(d.endsAt, timezone) : null} struck={d.calledOff} />
      {opponent ? (
        <TeamLogo name={opponent.opponentName ?? "?"} src={opponent.opponentLogoUrl} size="sm" />
      ) : (
        <span aria-hidden className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-surface-muted text-muted [&_svg]:size-4 [&_svg]:stroke-[1.75]">
          {d.isMatch ? <Trophy /> : <Dumbbell />}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className={cn("text-reflow block text-[15px] font-semibold leading-snug text-foreground", d.calledOff && "line-through")}>{d.title}</span>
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
                  <StatusBadge key={r} size="sm" icon={r === "COACH" ? <Megaphone /> : <Shirt />}>
                    {RELATION[r]}
                  </StatusBadge>
                ))
              : null}
          </span>
        ) : null}
      </span>
      {href ? <ChevronRight aria-hidden strokeWidth={1.75} className="row-chevron size-4 shrink-0 text-subtle" /> : null}
    </>
  );
  if (!href) return <div className="flex items-center gap-3 py-3.5">{content}</div>;
  return (
    <Link href={href} data-press className="row-link flex items-center gap-3 py-3.5">
      {content}
    </Link>
  );
}
