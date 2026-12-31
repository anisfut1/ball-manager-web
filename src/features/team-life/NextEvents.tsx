"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { PersonAvatar } from "@/components/ui/Avatar";
import { StatusBadge } from "@/components/ui/Badge";
import { Button, buttonClasses, IconButton } from "@/components/ui/Button";
import type { CoachBoardEventDto } from "@/lib/api/teamLife";
import { against } from "@/lib/ui/against";
import { displayName } from "@/lib/ui/display-name";
import { boardGroups, shortNames } from "./coach-board";
import { audience } from "./RemindBlock";
import { CountsRow } from "./CountsRow";
import { longDay, relativeDay, timeOf } from "./labels";

/** Visages montrés avant « + n ». */
const FACES = 8;

/**
 * Le prochain rendez-vous du coach en tête de page ; les flèches montrent les
 * suivants (séances et match des 7 prochains jours, choisis par l'API).
 */
export function NextEvents({ events, team, now, modified, active, onActive, timezone, matchHref, onOpenTraining, onRemind }: { events: CoachBoardEventDto[]; team: string; /** Heure de la dernière lecture : une séance commencée se relève, elle ne se relance plus. */ now: number; /** Séances modifiées, à signaler. */ modified: ReadonlySet<string>; active: number; onActive: (index: number) => void; timezone: string; matchHref: (matchId: string) => string; onOpenTraining: (occurrenceId: string) => void; /** Ouvre le panneau : rien ne part au premier appui. */ onRemind: (occurrenceId: string) => void }) {
  const index = Math.min(active, events.length - 1);
  const event = events[index];
  if (!event) return null;

  const training = event.stage === "TRAINING";
  const board = boardGroups(event);
  const names = shortNames(event.players.map((p) => p.licencie));
  const waiting = event.players.filter((p) => p.answer === "NONE").length;
  const coming = board?.groups.find((g) => g.answer === "YES")?.players ?? [];
  const running = training && Date.parse(event.startsAt) <= now;
  const day = relativeDay(event.startsAt, timezone, new Date(now));
  const eyebrow = running ? "Séance en cours" : `${training ? (index === 0 ? "Prochaine séance" : "Séance suivante") : index === 0 ? "Prochain rendez-vous, match" : "Match"}${day === "demain" || day === "aujourd'hui" ? `, ${day}` : ""}`;
  const place = [event.location ? displayName(event.location) : null, event.isHome === null ? null : event.isHome ? "à domicile" : "à l'extérieur", event.endsAt ? `jusqu'à ${timeOf(event.endsAt, timezone)}` : null].filter(Boolean).join(", ");

  return (
    <section aria-label="Prochains rendez-vous" className="surface-card @container p-5 sm:p-7">
      <div className="grid gap-x-10 gap-y-5 @3xl:grid-cols-[1fr_1.15fr] @3xl:items-center">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex min-h-11 items-center gap-1">
            <p className="text-reflow min-w-0 flex-1 text-sm text-muted">{eyebrow}</p>
            {events.length > 1 ? (
              <>
                <span className="type-numeric mr-1 text-[13px] text-muted" aria-live="polite">
                  {index + 1} sur {events.length}
                </span>
                <IconButton label="Rendez-vous précédent" disabled={index === 0} onClick={() => onActive(index - 1)}>
                  <ChevronLeft />
                </IconButton>
                <IconButton label="Rendez-vous suivant" disabled={index === events.length - 1} onClick={() => onActive(index + 1)}>
                  <ChevronRight />
                </IconButton>
              </>
            ) : null}
          </div>
          <h2 className="text-reflow text-2xl font-semibold leading-tight tracking-[-0.034em] text-foreground sm:text-[1.75rem]">
            {longDay(event.startsAt, timezone)}, {timeOf(event.startsAt, timezone)}
          </h2>
          {training ? null : <p className="text-reflow text-base font-semibold text-foreground">{event.opponent ? against(event.isHome, event.opponent).replace(/^./, (c) => c.toUpperCase()) : "Adversaire à confirmer"}</p>}
          {place ? <p className="text-reflow text-sm text-muted">{place}</p> : null}
          {modified.has(event.id) ? (
            <StatusBadge size="sm" tone="warning">
              Modifié
            </StatusBadge>
          ) : null}
        </div>

        <div className="flex min-w-0 flex-col gap-4 @3xl:row-span-2">
          {!board ? (
            <p className="text-[15px] text-muted">Disponibilités pas encore demandées</p>
          ) : board.total === 0 ? (
            <p className="text-[15px] text-muted">{training ? "Aucun joueur n'est rattaché à cette équipe" : "Aucun joueur concerné"}</p>
          ) : (
            <>
              <CountsRow items={board.counts} />
              {coming.length ? (
                <ul aria-label={board.counts[0]!.label} className="flex flex-wrap items-center pl-2">
                  {coming.slice(0, FACES).map(({ licencie: l }) => (
                    <li key={l.id} className="-ml-2 rounded-full ring-2 ring-surface-raised">
                      <PersonAvatar name={`${l.firstName} ${l.lastName}`} src={l.photoUrl} size="sm" />
                      <span className="sr-only">{names.get(l.id)}</span>
                    </li>
                  ))}
                  {coming.length > FACES ? <li className="ml-2 text-sm text-muted">+ {coming.length - FACES}</li> : null}
                </ul>
              ) : null}
              {/* Qui manque : les prénoms, sans ouvrir la séance. */}
              {board.groups
                .filter((g) => g.answer !== "YES")
                .map((g) => (
                  <p key={g.answer} className="text-reflow -mt-2 text-sm text-muted first-of-type:mt-0">
                    <span className="font-medium text-foreground">{g.label}</span> : {g.players.map((p) => names.get(p.licencie.id)).join(", ")}
                  </p>
                ))}
            </>
          )}
        </div>

        <div className="flex gap-2 [&>*]:flex-1 @3xl:[&>*]:flex-none">
          {training ? (
            <>
              {running ? (
                <Button variant="primary" size="lg" data-occurrence={event.id} onClick={() => onOpenTraining(event.id)}>
                  Faire l&apos;appel
                </Button>
              ) : null}
              {waiting && !running ? (
                <Button variant="primary" size="lg" className="px-4" onClick={() => onRemind(event.id)}>
                  {waiting === 1 ? `Relancer ${audience(team, 1)}` : `Relancer les ${waiting}`}
                </Button>
              ) : null}
              {running ? null : (
                <Button size="lg" aria-label="Ouvrir la séance" className="px-4" data-occurrence={event.id} onClick={() => onOpenTraining(event.id)}>
                  Ouvrir<span className="-ml-1 max-sm:hidden">la séance</span>
                </Button>
              )}
            </>
          ) : (
            <Link href={matchHref(event.id)} className={buttonClasses({ variant: "secondary", size: "lg" })}>
              Ouvrir le match
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
