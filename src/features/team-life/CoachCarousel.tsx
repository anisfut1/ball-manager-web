"use client";

import { Fragment, useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import Link from "next/link";
import { Check, ChevronLeft, ChevronRight, Dumbbell, HelpCircle, MapPin, Trophy, X } from "lucide-react";
import { PersonAvatar } from "@/components/ui/Avatar";
import { Button, buttonClasses, IconButton } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { cn } from "@/components/ui/cn";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/ui/States";
import { ApiError } from "@/lib/api/client";
import type { CoachBoardDto, CoachBoardEventDto } from "@/lib/api/teamLife";
import { displayName } from "@/lib/ui/display-name";
import { boardGroups, decimal, shortNames, wrap, type Answer, type Mark } from "./coach-board";
import { dayOf, timeOf } from "./labels";
import type { TeamLifeClient } from "./team-life-client";

const upper = (v: string) => v.charAt(0).toUpperCase() + v.slice(1);

/**
 * Carrousel du coach (demande de Rida, plan 25) : le prochain rendez-vous
 * d'abord, puis les suivants des 7 prochains jours, enfin les dernières
 * présences. L'API choisit les vues et refuse qui ne gère pas l'équipe :
 * dans ce cas rien ne s'affiche. Une panne ne cache jamais le reste de la page.
 */
export function CoachCarousel({ client, teamId, version, timezone, matchHref, onOpenTraining }: { client: TeamLifeClient; teamId: string; version: number; timezone: string; matchHref: (matchId: string) => string; onOpenTraining: (occurrenceId: string) => void }) {
  const [state, setState] = useState<{ board: CoachBoardDto | null; hidden: boolean; title: string } | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    client
      .coachBoard(teamId)
      .then((board) => !cancelled && setState({ board, hidden: false, title: titleOf(board, Date.now()) }))
      // Une actualisation ratée garde les vues déjà affichées.
      .catch((err: unknown) => !cancelled && setState((s) => (s?.board ? s : { board: null, title: "", hidden: err instanceof ApiError && err.status === 403 })));
    return () => {
      cancelled = true;
    };
  }, [client, teamId, version, attempt]);

  if (!state) return <ListSkeleton rows={4} />;
  if (state.hidden) return null;
  if (!state.board) {
    return (
      <ErrorState
        title="Réponses indisponibles"
        description="Le reste de la page fonctionne."
        action={
          <Button variant="secondary" onClick={() => (setState(null), setAttempt((n) => n + 1))}>
            Réessayer
          </Button>
        }
      />
    );
  }
  const { events, history } = state.board;
  return (
    <Slides
      title={state.title}
      items={[
        ...events.map((e, i) => ({ key: e.id, node: <EventSlide event={e} first={i === 0} timezone={timezone} matchHref={matchHref} onOpenTraining={onOpenTraining} /> })),
        { key: "bilan", node: <HistorySlide history={history} timezone={timezone} onOpenTraining={onOpenTraining} /> },
      ]}
    />
  );
}

/** Pendant les vacances, l'API donne le premier rendez-vous des 28 jours : ne pas annoncer « 7 jours ». */
function titleOf(board: CoachBoardDto, now: number): string {
  const first = board.events[0];
  if (!first) return "Présences";
  return Date.parse(first.startsAt) - now > 7 * 86_400_000 ? "À venir" : "Les 7 prochains jours";
}

/** Copies ajoutées à la fin et au début pour tourner sans fin ; deux à la fin, car l'ordinateur montre deux vues. */
const TAIL = 2;

function Slides({ title, items }: { title: string; items: { key: string; node: ReactNode }[] }) {
  const count = items.length;
  const loop = count > 1;
  const track = useRef<HTMLDivElement>(null);
  const settle = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [active, setActive] = useState(0);
  const index = Math.min(active, count - 1);
  const slots = loop ? [items[count - 1]!, ...items, ...Array.from({ length: TAIL }, (_, i) => items[i % count]!)] : items;

  const jump = useCallback(
    (slot: number, smooth: boolean) => {
      const el = track.current;
      const child = el?.children[slot] as HTMLElement | undefined;
      if (!el || !child) return;
      const left = child.offsetLeft - parseFloat(getComputedStyle(el).paddingLeft || "0");
      el.scrollTo?.({ left, behavior: smooth && !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "smooth" : "instant" });
    },
    [track],
  );

  // Au départ, et si le nombre de vues change (séance terminée ou annulée) : la vue en cours, sans défilement visible.
  useEffect(() => {
    if (loop) jump(index + 1, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- l'index suit le doigt ; seul un changement de vues repositionne
  }, [count, loop, jump]);
  useEffect(() => () => clearTimeout(settle.current), []);

  function onScroll() {
    clearTimeout(settle.current);
    settle.current = setTimeout(() => {
      const el = track.current;
      if (!el || !loop) return;
      const pad = parseFloat(getComputedStyle(el).paddingLeft || "0");
      const offsets = [...el.children].map((c) => Math.abs((c as HTMLElement).offsetLeft - pad - el.scrollLeft));
      const slot = offsets.indexOf(Math.min(...offsets));
      const real = wrap(slot - 1, count);
      setActive(real);
      // Arrivé sur une copie : on repart de la vraie vue, au même endroit de l'écran.
      if (slot !== real + 1) jump(real + 1, false);
    }, 120);
  }

  const go = (step: 1 | -1) => {
    setActive(wrap(index + step, count));
    jump(index + 1 + step, true);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (!loop || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
    e.preventDefault();
    go(e.key === "ArrowRight" ? 1 : -1);
  };

  return (
    <section aria-label={title} onKeyDown={onKeyDown} className="flex min-w-0 flex-col gap-3">
      <div className="flex min-h-11 items-center gap-2">
        <h2 className="min-w-0 flex-1 text-[17px] font-medium text-foreground">{title}</h2>
        {loop ? (
          <>
            <IconButton label="Vue précédente" variant="outline" onClick={() => go(-1)}>
              <ChevronLeft />
            </IconButton>
            <IconButton label="Vue suivante" variant="outline" onClick={() => go(1)}>
              <ChevronRight />
            </IconButton>
          </>
        ) : null}
      </div>
      <div ref={track} onScroll={onScroll} className="scrollbar-none relative -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto overscroll-x-contain px-4 sm:mx-0 sm:scroll-px-0 sm:px-0">
        {slots.map((item, slot) => {
          const copy = loop && (slot === 0 || slot > count);
          return (
            <div key={`${slot}-${item.key}`} inert={copy} aria-hidden={copy || undefined} data-copy={copy || undefined} className={cn("shrink-0 snap-start", loop ? "w-[calc(100%-22px)] md:w-[calc(50%-6px)]" : "w-full")}>
              {item.node}
            </div>
          );
        })}
      </div>
      {loop ? (
        <div className="flex items-center justify-center gap-1.5">
          {items.map((item, i) => (
            <span key={item.key} aria-hidden className={cn("h-2 rounded-full transition-[width] duration-200", i === index ? "w-[22px] bg-foreground" : "w-2 bg-border-strong")} />
          ))}
          <span className="type-meta type-numeric ml-2" aria-live="polite">
            {index + 1} sur {count}
          </span>
        </div>
      ) : null}
    </section>
  );
}

const TONE: Record<Answer, { bar: string; ring: string; badge: string; icon: ReactNode }> = {
  YES: { bar: "bg-success", ring: "ring-2 ring-success", badge: "bg-success text-surface-raised", icon: <Check strokeWidth={3.5} /> },
  MAYBE: { bar: "bg-late", ring: "ring-2 ring-late", badge: "bg-late text-foreground", icon: <HelpCircle strokeWidth={3} /> },
  NO: { bar: "bg-danger", ring: "ring-2 ring-danger", badge: "bg-danger text-surface-raised", icon: <X strokeWidth={3.5} /> },
  NONE: { bar: "border border-border-strong bg-surface-sunken", ring: "opacity-70", badge: "", icon: null },
};

function Headline({ value, label }: { value: string; label: string }) {
  return (
    <p className="flex items-baseline gap-2">
      <span className="type-numeric text-[42px] font-medium leading-none text-foreground">{value}</span>
      <span className="text-sm text-muted">{label}</span>
    </p>
  );
}

function EventSlide({ event, first, timezone, matchHref, onOpenTraining }: { event: CoachBoardEventDto; first: boolean; timezone: string; matchHref: (id: string) => string; onOpenTraining: (id: string) => void }) {
  const training = event.stage === "TRAINING";
  const board = boardGroups(event);
  const names = shortNames(event.players.map((p) => p.licencie));
  const waiting = event.players.filter((p) => p.answer === "NONE").length;
  const title = training ? "Entraînement" : event.opponent ? `Contre ${displayName(event.opponent)}` : "Adversaire à confirmer";
  const when = `${upper(dayOf(event.startsAt, timezone))} · ${timeOf(event.startsAt, timezone)}${event.endsAt ? `–${timeOf(event.endsAt, timezone)}` : ""}${training || event.isHome === null ? "" : event.isHome ? " · Domicile" : " · Extérieur"}`;
  return (
    <Card className="flex h-full flex-col gap-3.5">
      <div className="flex items-start gap-3">
        <span aria-hidden className={cn("inline-flex size-10 shrink-0 items-center justify-center rounded-[var(--radius-sm)] [&_svg]:size-5", training ? "bg-info-soft text-info" : "bg-accent-soft text-accent-text")}>
          {training ? <Dumbbell /> : <Trophy />}
        </span>
        <div className="min-w-0">
          <p className="text-xs font-medium text-accent-text">{first ? "Prochain rendez-vous" : training ? "Ensuite" : "Match"}</p>
          <h3 className="text-reflow text-base font-medium leading-snug text-foreground">{title}</h3>
          <p className="type-meta">{when}</p>
          {event.location ? (
            <p className="type-meta flex items-center gap-1 [&_svg]:size-3.5 [&_svg]:shrink-0">
              <MapPin aria-hidden />
              <span className="truncate">{displayName(event.location)}</span>
            </p>
          ) : null}
        </div>
      </div>
      {!board ? (
        <p className="text-sm text-muted">Disponibilités pas encore demandées</p>
      ) : board.total === 0 ? (
        <p className="text-sm text-muted">{training ? "Aucun joueur n'est rattaché à cette équipe" : "Aucun joueur concerné"}</p>
      ) : (
        <>
          <Headline value={String(board.yes)} label={board.headline} />
          <div aria-hidden className="flex h-3 gap-[2px] overflow-hidden rounded-[4px]">
            {board.groups.map((g) => (
              <span key={g.answer} className={TONE[g.answer].bar} style={{ flex: g.players.length }} />
            ))}
          </div>
          {board.groups.map((g) => (
            <div key={g.answer} className="flex flex-col gap-1.5">
              <h4 className="flex items-center gap-1.5 text-[13px] text-muted">
                <span aria-hidden className={cn("size-2.5 rounded-[3px]", TONE[g.answer].bar)} />
                {g.label} <span className="font-medium text-foreground">{g.players.length}</span>
              </h4>
              <ul className="grid grid-cols-5 gap-y-2 sm:grid-cols-6 lg:grid-cols-7">
                {g.players.map(({ licencie: l }) => (
                  <li key={l.id} className="flex min-w-0 flex-col items-center gap-1">
                    <span className="relative inline-flex">
                      <PersonAvatar name={`${l.firstName} ${l.lastName}`} src={l.photoUrl} className={TONE[g.answer].ring} />
                      {TONE[g.answer].icon ? (
                        <span aria-hidden className={cn("absolute -bottom-1 -right-1 inline-flex size-4 items-center justify-center rounded-full ring-2 ring-surface-raised [&_svg]:size-2.5", TONE[g.answer].badge)}>
                          {TONE[g.answer].icon}
                        </span>
                      ) : null}
                    </span>
                    <span className="max-w-full truncate px-0.5 text-[11px] text-muted">{names.get(l.id)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </>
      )}
      <div className="mt-auto pt-1">
        {training ? (
          // La relance s'écrit et s'envoie dans la fiche de la séance : jamais au premier appui.
          <Button variant="secondary" className="w-full" onClick={() => onOpenTraining(event.id)}>
            {waiting === 0 ? "Ouvrir la séance" : waiting === 1 ? "Relancer le joueur sans réponse" : `Relancer les ${waiting} sans réponse`}
          </Button>
        ) : (
          <Link href={matchHref(event.id)} className={buttonClasses({ variant: "secondary", className: "w-full" })}>
            Ouvrir le match
          </Link>
        )}
      </div>
    </Card>
  );
}

const MARK: Record<"PRESENT" | "LATE" | "ABSENT", { cell: string; letter: string; word: string }> = {
  PRESENT: { cell: "bg-success/20", letter: "", word: "présent" },
  LATE: { cell: "bg-late text-foreground", letter: "R", word: "en retard" },
  ABSENT: { cell: "bg-danger text-surface-raised", letter: "A", word: "absent" },
};

function HistorySlide({ history, timezone, onOpenTraining }: { history: CoachBoardDto["history"]; timezone: string; onOpenTraining: (id: string) => void }) {
  const { sessions, players, average } = history;
  const names = shortNames(players.map((p) => p.licencie));
  const shortDate = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { timeZone: timezone, day: "numeric", month: "numeric" });
  return (
    <Card className="flex h-full flex-col gap-3">
      <div>
        <p className="text-xs font-medium text-accent-text">Bilan</p>
        <h3 className="text-base font-medium text-foreground">{sessions.length > 1 ? `Les ${sessions.length} dernières séances` : "Les dernières séances"}</h3>
        {sessions.length ? <p className="type-meta">Les plus absents d&apos;abord</p> : null}
      </div>
      {sessions.length === 0 || average === null ? (
        <p className="text-sm text-muted">Les présences d&apos;une séance, une fois validées, donneront ce bilan.</p>
      ) : (
        <>
          <Headline value={decimal(average)} label={`joueurs en moyenne, sur ${players.length}`} />
          <ul aria-label="Légende" className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted">
            {(["PRESENT", "LATE", "ABSENT"] as const).map((m) => (
              <li key={m} className="inline-flex items-center gap-1.5">
                <span aria-hidden className={cn("inline-flex size-4 items-center justify-center rounded-[4px] text-[9px] font-semibold", MARK[m].cell)}>
                  {MARK[m].letter}
                </span>
                {{ PRESENT: "Présent", LATE: "Retard", ABSENT: "Absent" }[m]}
              </li>
            ))}
          </ul>
          <table className="w-full table-fixed border-separate border-spacing-[3px]">
            <caption className="sr-only">Présences, joueur par joueur</caption>
            <thead>
              <tr>
                <th scope="col" className="w-[62px]">
                  <span className="sr-only">Joueur</span>
                </th>
                {sessions.map((s) => (
                  <th key={s.id} scope="col" className="p-0 font-normal">
                    <button type="button" aria-label={`Ouvrir la séance du ${dayOf(s.startsAt, timezone)}, ${s.present} présents`} onClick={() => onOpenTraining(s.id)} className="type-numeric min-h-8 w-full rounded-[4px] text-center text-[10px] text-muted underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40">
                      {/* Sur un très petit écran, le mois passe sous le jour. */}
                      {shortDate(s.startsAt).split("/").map((part, i) => (i ? <Fragment key={part + i}>/<wbr />{part}</Fragment> : part))}
                    </button>
                  </th>
                ))}
                <th scope="col" className="w-7 text-right text-[10px] font-normal text-muted">
                  <abbr title="absences" className="no-underline">
                    abs.
                  </abbr>
                </th>
              </tr>
            </thead>
            <tbody>
              {players.map((p) => (
                <tr key={p.licencie.id}>
                  <th scope="row" className="truncate text-left text-[13px] font-normal text-foreground">
                    {names.get(p.licencie.id)}
                  </th>
                  {p.marks.map((m, i) => (
                    <Cell key={sessions[i]!.id} mark={m} />
                  ))}
                  <td className={cn("type-numeric text-right text-[13px]", p.absent ? "font-medium text-foreground" : "text-subtle")}>{p.absent}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row" className="pt-1 text-left text-xs font-normal text-muted">
                  Présents
                </th>
                {sessions.map((s) => (
                  <td key={s.id} className="type-numeric pt-1 text-center text-[13px] font-medium text-foreground">
                    {s.present}
                  </td>
                ))}
                <td />
              </tr>
            </tfoot>
          </table>
        </>
      )}
    </Card>
  );
}

function Cell({ mark }: { mark: Mark }) {
  const m = mark ? MARK[mark] : null;
  return (
    <td className={cn("h-6 rounded-[4px] p-0 text-center text-[11px] font-semibold", m ? m.cell : "border border-dashed border-border-strong")}>
      <span aria-hidden>{m?.letter}</span>
      <span className="sr-only">{m?.word ?? "inconnu"}</span>
    </td>
  );
}
