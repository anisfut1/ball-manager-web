"use client";

import { useCallback, useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PersonAvatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { ChoiceSegments } from "@/components/ui/ChoiceSegments";
import { cn } from "@/components/ui/cn";
import { Field, FormMessage, Input, Textarea } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { useLatestRef } from "@/components/ui/useLatestRef";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/ui/States";
import { zonedIso } from "@/features/derogation-requests/labels";
import type { ConvocationDraftDto, ConvocationPreviewDto, MatchAvailabilityValue, MatchTeamLifeDto } from "@/lib/api/teamLife";
import { isAdultTeam } from "@/features/teams/team-groups";
import { displayName } from "@/lib/ui/display-name";
import { rememberInUrl } from "@/lib/ui/remember-in-url";
import { dateKeyOf, longDay, matchTitle, timeOf } from "./labels";
import { Mark } from "./LaundrySheet";
import { matchChangeText } from "./match-changes";
import { conflictsByPerson } from "./match-conflicts";
import { joinNames } from "./reach";
import { audience } from "./RemindBlock";
import type { TeamLifeClient } from "./team-life-client";

type Step = 1 | 2 | 3;
const TITLES: Record<Step, string> = { 1: "Qui joue ?", 2: "Le rendez-vous", 3: "Tout est bon ?" };
const ANSWER: Record<MatchAvailabilityValue | "NONE", { label: string; tone: string }> = {
  AVAILABLE: { label: "Disponible", tone: "text-success" },
  UNCERTAIN: { label: "Incertain·e", tone: "text-warning" },
  NONE: { label: "Sans réponse", tone: "text-muted" },
  UNAVAILABLE: { label: "Indisponible", tone: "text-danger" },
};
/** Le brouillon part quand on s'arrête d'écrire. */
const SAVE_AFTER = 500;
const BEFORE = [45, 60, 75];

/** « 14:00 » moins 45 minutes (heure du club). */
function minus(time: string, minutes: number): string {
  const [h, m] = time.split(":").map(Number) as [number, number];
  const total = (h * 60 + m - minutes + 24 * 60) % (24 * 60);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

/** « 1 h 15 avant le match » ; après le match : à corriger. */
export function beforeLabel(meeting: string, match: string): string {
  const minutes = (time: string) => time.split(":").reduce((total, part) => total * 60 + Number(part), 0);
  const gap = minutes(match) - minutes(meeting);
  if (gap === 0) return "À l'heure du match";
  if (gap < 0) return "Après le début du match : à vérifier";
  const hours = Math.floor(gap / 60);
  const rest = gap % 60;
  return `${[hours ? `${hours} h` : null, rest ? (hours ? String(rest).padStart(2, "0") : `${rest} min`) : null].filter(Boolean).join(" ")} avant le match`;
}

const stepFromUrl = (): Step => {
  const value = Number(new URLSearchParams(window.location.search).get("etape"));
  return value === 2 || value === 3 ? value : 1;
};

/**
 * Préparer ou modifier la convocation. Téléphone : trois écrans courts (qui,
 * rendez-vous, aperçu), le retour du navigateur recule d'une étape.
 * Ordinateur : tout sur une page. Le brouillon s'enregistre au fil de l'eau et
 * l'aperçu est celui de l'API ; les familles ne voient rien avant l'envoi.
 */
export function ConvocationEditor({ client, data, timezone, matchHref }: { client: TeamLifeClient; data: MatchTeamLifeDto; timezone: string; matchHref: string }) {
  const router = useRouter();
  const match = data.match;
  const away = match.isHome === false;
  const matchTime = match.startsAt ? timeOf(match.startsAt, timezone) : null;
  const matchDay = match.startsAt ? dateKeyOf(match.startsAt, timezone) : null;
  const known = new Set(data.availability.roster.map((r) => r.licencie.id));
  // Déjà convoqué puis sorti de l'équipe : l'API le garde, l'écran aussi. À chacun d'être décoché, jamais perdu en silence.
  const roster = [
    ...data.availability.roster.map((r) => ({ ...r, gone: false })),
    ...(data.convocation?.recipients ?? []).filter((r) => !known.has(r.licencie.id)).map((r) => ({ licencie: r.licencie, response: null, respondedAt: null, gone: true })),
  ];
  /** À domicile, le gymnase du match n'est pas un choix du coach : `null`, il suivra si la salle change. */
  const ownPoint = (point: string | null) => (!away && point === match.venueName ? null : point);
  // La salle a changé et le rendez-vous était à l'ancienne : il suit la nouvelle, et on le dit.
  const oldVenue = data.convocation?.sent?.matchSnapshot.venueName ?? null;
  const moved = !away && Boolean(match.venueName) && oldVenue !== null && oldVenue !== match.venueName && data.convocation?.draft.meetingPoint === oldVenue;
  const revision = data.convocation?.revision ?? 0;

  const [draft, setDraft] = useState(data.convocation?.draft ?? null);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set(data.convocation?.draft.licencieIds ?? []));
  const [meetingTime, setMeetingTime] = useState(data.convocation?.draft.meetingAt ? timeOf(data.convocation.draft.meetingAt, timezone) : minus(matchTime ?? "18:00", 60));
  const [otherTime, setOtherTime] = useState(false);
  const [meetingPoint, setMeetingPoint] = useState((moved ? null : data.convocation?.draft.meetingPoint) ?? (away ? "" : (match.venueName ?? "")));
  const [message, setMessage] = useState(data.convocation?.draft.coachMessage ?? "");
  const [pointError, setPointError] = useState(false);

  const body = {
    licencieIds: roster.map((r) => r.licencie.id).filter((id) => selected.has(id)),
    // Date du match inconnue : l'heure déjà choisie n'est pas touchée.
    ...(matchDay ? { meetingAt: new Date(zonedIso(matchDay, meetingTime, timezone)).toISOString() } : {}),
    meetingPoint: ownPoint(meetingPoint.trim() || null),
    coachMessage: message.trim() || null,
  };
  const key = JSON.stringify(body);
  /** La même clé, pour ce que le serveur a déjà. */
  const keyOf = (d: ConvocationDraftDto) => JSON.stringify({ licencieIds: roster.map((r) => r.licencie.id).filter((id) => d.licencieIds.includes(id)), ...(matchDay ? { meetingAt: d.meetingAt ? new Date(d.meetingAt).toISOString() : null } : {}), meetingPoint: ownPoint(d.meetingPoint), coachMessage: d.coachMessage });
  const keyOfRef = useLatestRef(keyOf);
  const saved = useRef<string | null>(draft ? keyOf(draft) : null);

  const [startError, setStartError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  // Première préparation : l'API crée le brouillon avec les disponibles déjà choisis.
  useEffect(() => {
    if (draft) return;
    let cancelled = false;
    client
      .saveDraft(match.id, {})
      .then((dto) => {
        if (cancelled || !dto.convocation) return;
        setSelected(new Set(dto.convocation.draft.licencieIds));
        saved.current = keyOfRef.current(dto.convocation.draft);
        setDraft(dto.convocation.draft);
      })
      .catch((err: unknown) => !cancelled && setStartError(err instanceof Error ? err.message : "Réessaie dans un instant."));
    return () => {
      cancelled = true;
    };
  }, [client, draft, match.id, attempt, keyOfRef]);

  // Enregistrer puis relire l'aperçu, un envoi à la fois ; seul le dernier compte.
  const [preview, setPreview] = useState<{ key: string; data: ConvocationPreviewDto } | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const latest = useRef({ key, body });
  const queue = useRef<Promise<void>>(Promise.resolve());
  const leaving = useRef(false);
  const started = draft !== null;
  useEffect(() => {
    latest.current = { key, body };
  });
  /** Écrit ce qui est à l'écran. Pendant l'appel, on ne sait plus ce que le serveur a : l'aperçu affiché est périmé. */
  const write = useCallback(async () => {
    const now = latest.current;
    saved.current = null;
    await client.saveDraft(match.id, now.body);
    saved.current = now.key;
  }, [client, match.id]);
  const sync = useCallback(() => {
    queue.current = queue.current.then(async () => {
      if (leaving.current) return;
      const now = latest.current;
      try {
        if (saved.current !== now.key) {
          setPreview((p) => (p ? { ...p, key: "" } : p));
          await write();
        }
        const next = await client.preview(match.id);
        if (latest.current.key !== now.key || saved.current !== now.key) return;
        setPreview({ key: now.key, data: next });
        setSyncError(null);
      } catch (err) {
        if (latest.current.key === now.key) setSyncError(err instanceof Error ? err.message : "Réessaie dans un instant.");
      }
    });
  }, [client, match.id, write]);
  useEffect(() => {
    if (!started) return;
    const timer = setTimeout(sync, SAVE_AFTER);
    return () => clearTimeout(timer);
  }, [key, started, sync]);
  // Page quittée avant la fin du délai (menu, retour) : le brouillon part quand même.
  const unsaved = useCallback(() => started && !leaving.current && saved.current !== latest.current.key, [started]);
  useEffect(
    () => () => {
      if (unsaved()) queue.current = queue.current.then(write).catch(() => undefined);
    },
    [unsaved, write],
  );
  /** « Le match » : on attend l'enregistrement, pour que la fiche montre le bon brouillon ; un échec y est dit. */
  function leave(event: MouseEvent<HTMLAnchorElement>) {
    if (!unsaved() || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    queue.current = queue.current.then(write).then(
      () => {
        leaving.current = true;
        router.push(`${matchHref}#vie-equipe`);
      },
      () => {
        leaving.current = true;
        router.push(`${matchHref}?envoi=perdu#vie-equipe`);
      },
    );
  }

  const [step, setStep] = useState<Step>(1);
  /** D'où l'on vient, étape par étape : le retour du navigateur ne sert que s'il mène à l'étape annoncée. */
  const trail = useRef<Step[]>([]);
  const title = useRef<HTMLHeadingElement>(null);
  const moving = useRef(false);
  useEffect(() => {
    // Lue après le premier affichage : le serveur ne connaît que la première étape.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setStep(stepFromUrl());
    const onPop = () => {
      trail.current.pop();
      moving.current = true;
      setStep(stepFromUrl());
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  useEffect(() => {
    if (!moving.current) return;
    title.current?.focus({ preventScroll: true });
    title.current?.scrollIntoView?.({ block: "center" });
  }, [step]);
  const go = (next: Step) => {
    trail.current.push(step);
    moving.current = true;
    rememberInUrl({ etape: next === 1 ? null : String(next) }, { push: true });
    setStep(next);
  };
  const back = () => {
    const previous = (step - 1) as Step;
    if (trail.current.at(-1) === previous) return window.history.back();
    moving.current = true;
    rememberInUrl({ etape: previous === 1 ? null : String(previous) });
    setStep(previous);
  };

  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  async function send() {
    if (sending) return;
    setSending(true);
    setSendError(null);
    try {
      // L'API envoie le dernier brouillon enregistré : on réécrit d'abord ce qui est à l'écran (autre onglet, autre coach).
      await queue.current;
      await write();
      await client.send(match.id);
      leaving.current = true;
      router.push(`${matchHref}?envoi=${revision > 0 ? "maj" : "convocation"}#vie-equipe`);
    } catch (err) {
      setSendError(err instanceof Error ? err.message : "L'envoi a échoué. Réessaie.");
      setSending(false);
    }
  }

  const adults = isAdultTeam(match.team.name);
  const change = data.convocation ? matchChangeText(data.convocation, match, timezone) : null;
  const elsewhere = new Map(conflictsByPerson(data.conflicts, timezone).map((c) => [c.licencieId, c.text]));
  const unavailable = roster.filter((r) => r.response === "UNAVAILABLE" && selected.has(r.licencie.id)).map((r) => r.licencie.firstName);
  const count = body.licencieIds.length;
  const left = roster.length - count;
  const fresh = preview?.key === key;
  const blockers = preview?.data.blockers ?? [];
  const quick = matchTime ? BEFORE.map((m) => minus(matchTime, m)) : [];
  const late = matchTime !== null && meetingTime > matchTime;
  const custom = otherTime || !quick.includes(meetingTime);
  const players = `${count} joueur${count > 1 ? "s" : ""} choisi${count > 1 ? "s" : ""}`;

  const toggle = (id: string) =>
    setSelected((ids) => {
      const next = new Set(ids);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const sendButton = (
    <Button variant="primary" size="lg" className="w-full" loading={sending || (!fresh && !syncError)} disabled={!fresh || late || blockers.length > 0} onClick={() => void send()}>
      {sending ? "Envoi…" : !fresh && !syncError ? "Aperçu en cours…" : revision > 0 ? "Envoyer la mise à jour" : "Envoyer la convocation"}
    </Button>
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        {step > 1 ? (
          <button type="button" onClick={back} className={cn(BACK, "lg:hidden")}>
            <ArrowLeft aria-hidden strokeWidth={1.5} className="size-4" />
            {TITLES[(step - 1) as Step]}
          </button>
        ) : null}
        <Link href={`${matchHref}#vie-equipe`} onClick={leave} className={cn(BACK, step > 1 && "max-lg:hidden")}>
          <ArrowLeft aria-hidden strokeWidth={1.5} className="size-4" />
          Le match
        </Link>
        <div role="img" aria-label={`Étape ${step} sur 3`} className="grid grid-cols-3 gap-1.5 lg:hidden">
          {([1, 2, 3] as const).map((n) => (
            <span key={n} className={cn("h-1 rounded-full", n <= step ? "bg-foreground" : "bg-border-strong")} />
          ))}
        </div>
        <h1 ref={title} tabIndex={-1} className="type-title scroll-mt-24 text-foreground outline-none">
          <span className="lg:hidden">{TITLES[step]}</span>
          <span className="max-lg:hidden">{revision > 0 ? "Modifier la convocation" : "Convocation"}</span>
        </h1>
        <p className="text-reflow text-[17px] leading-snug text-muted">
          {matchTitle(match)}
          {match.startsAt ? `, ${longDay(match.startsAt, timezone).toLowerCase()} à ${matchTime}` : ""}
          {match.venueName ? `, ${displayName(match.venueName)}` : ""}
        </p>
        {match.venueAddress ? <p className="text-reflow -mt-2 text-sm text-muted">{match.venueAddress}</p> : null}
      </div>

      {!matchDay ? <Notice tone="warning">La date du match n&apos;est pas encore connue : la convocation pourra partir ensuite.</Notice> : null}
      {change ? (
        <Notice tone="warning" title={change.title}>
          {change.detail}. {moved ? `Le rendez-vous suit la nouvelle salle : ${displayName(match.venueName!)}. ` : ""}Vérifie l&apos;heure et le lieu du rendez-vous, puis envoie la mise à jour.
        </Notice>
      ) : null}

      {startError ? (
        <ErrorState title="Convocation indisponible" description={startError} action={<Button onClick={() => (setStartError(null), setAttempt((n) => n + 1))}>Réessayer</Button>} />
      ) : !started ? (
        <ListSkeleton rows={6} />
      ) : (
        <fieldset disabled={sending} className="grid min-w-0 gap-6 lg:grid-cols-2 lg:items-start">
          <section aria-labelledby="who-title" className={cn("flex min-w-0 flex-col gap-3", step !== 1 && "max-lg:hidden")}>
            <div className="hidden items-baseline justify-between gap-3 px-1 lg:flex">
              <h2 id="who-title" className="type-section text-foreground">
                {TITLES[1]}
              </h2>
              <span className="type-numeric text-[15px] text-muted">
                {count} sur {roster.length}
              </span>
            </div>
            {roster.length === 0 ? (
              <p className="surface-card p-5 text-[15px] text-muted">Aucun joueur n&apos;est rattaché à cette équipe (liste des joueurs).</p>
            ) : (
              <ul className="surface-card divide-y divide-border px-4 sm:px-5">
                {roster.map((r) => {
                  const id = r.licencie.id;
                  const checked = selected.has(id);
                  const answer = r.gone ? { label: "Plus dans l'équipe", tone: "text-warning" } : ANSWER[r.response ?? "NONE"];
                  return (
                    <li key={id}>
                      <label className="flex min-h-16 cursor-pointer items-center gap-3 py-2.5">
                        <PersonAvatar name={`${r.licencie.firstName} ${r.licencie.lastName}`} src={r.licencie.photoUrl} />
                        <span className="text-reflow min-w-0 flex-1">
                          <span className={cn("block text-base tracking-[-0.02em] text-foreground", checked ? "font-semibold" : "font-medium")}>
                            {r.licencie.firstName} {r.licencie.lastName}
                          </span>
                          <span className={cn("block text-sm", answer.tone)}>{answer.label}</span>
                          {elsewhere.has(id) ? <span className="block text-sm text-warning">{elsewhere.get(id)}</span> : null}
                        </span>
                        <input type="checkbox" checked={checked} onChange={() => toggle(id)} className="peer sr-only" />
                        <Mark checked={checked} />
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}
            {unavailable.length ? <Unavailable names={unavailable} /> : null}
            <Foot note={count ? players : "Choisis au moins un joueur"}>
              <Button variant="primary" size="lg" disabled={count === 0} onClick={() => go(2)}>
                Continuer
              </Button>
            </Foot>
          </section>

          <div className={cn("flex min-w-0 flex-col gap-6", step === 1 && "max-lg:hidden")}>
            <section aria-labelledby="meeting-title" className={cn("flex flex-col gap-3", step !== 2 && "max-lg:hidden")}>
              <h2 id="meeting-title" className="type-section hidden px-1 text-foreground lg:block">
                {TITLES[2]}
              </h2>
              <div className="surface-card flex flex-col gap-5 p-5">
                <div className="flex flex-col gap-2">
                  <p className="px-1 text-sm font-semibold text-foreground">Heure de rendez-vous</p>
                  {quick.length ? (
                    <ChoiceSegments
                      label="Heure de rendez-vous"
                      value={custom ? "autre" : meetingTime}
                      onChange={(value) => {
                        setOtherTime(value === "autre");
                        if (value !== "autre") setMeetingTime(value);
                      }}
                      items={[...quick].sort().map((time) => ({ value: time, label: time })).concat({ value: "autre", label: "Autre" })}
                    />
                  ) : null}
                  {custom || !quick.length ? <Input type="time" aria-label="Autre heure" variant="soft" value={meetingTime} step={300} onChange={(e) => e.target.value && setMeetingTime(e.target.value)} /> : null}
                  {matchTime ? <p className={cn("px-1 text-sm", late ? "font-medium text-danger" : "text-muted")}>{beforeLabel(meetingTime, matchTime)}</p> : null}
                </div>
                <Field label="Lieu de rendez-vous" required={away} error={pointError && !meetingPoint.trim() ? "Match à l'extérieur : indique le lieu de rendez-vous" : undefined} hint={away ? "Par exemple le parking du gymnase" : "Par défaut, le gymnase du match"}>
                  {(props) => <Input {...props} variant="soft" value={meetingPoint} maxLength={160} onChange={(e) => setMeetingPoint(e.target.value)} placeholder={away ? undefined : (match.venueName ?? undefined)} />}
                </Field>
                <Field label="Message du coach" optional>
                  {(props) => <Textarea {...props} variant="soft" rows={3} value={message} maxLength={1000} onChange={(e) => setMessage(e.target.value)} placeholder="Merci de prendre le survêtement et la tenue blanche" />}
                </Field>
              </div>
              <Foot>
                <Button
                  variant="primary"
                  size="lg"
                  onClick={() => {
                    if (away && !meetingPoint.trim()) return setPointError(true);
                    go(3);
                  }}
                >
                  Voir l&apos;aperçu
                </Button>
              </Foot>
            </section>

            <section aria-labelledby="preview-title" className={cn("flex flex-col gap-3", step !== 3 && "max-lg:hidden")}>
              <h2 id="preview-title" className="type-section hidden px-1 text-foreground lg:block">
                Ce que {adults ? "les joueurs" : "les familles"} recevront
              </h2>
              {syncError ? (
                <ErrorState title="Aperçu indisponible" description={syncError} action={<Button onClick={() => (setSyncError(null), sync())}>Réessayer</Button>} />
              ) : !preview ? (
                <ListSkeleton rows={3} />
              ) : (
                <div aria-busy={!fresh} className={cn("flex flex-col gap-3 transition-opacity", !fresh && "opacity-60")}>
                  {preview.data.samples.map((sample) => (
                    <figure key={sample.audience} className="surface-card p-5">
                      <figcaption className="text-sm font-semibold text-muted">{sample.audience === "GUARDIAN" ? "Pour un parent" : "Pour un joueur majeur"}</figcaption>
                      <p className="text-reflow mt-2 whitespace-pre-line text-[15px] leading-relaxed text-foreground">{sample.text}</p>
                    </figure>
                  ))}
                  <dl className="surface-card divide-y divide-border px-4 lg:hidden">
                    <Line title={players} detail={joinNames(roster.filter((r) => selected.has(r.licencie.id)).map((r) => r.licencie.firstName))} onEdit={() => go(1)} />
                    <Line title={`Rendez-vous à ${meetingTime}`} detail={meetingPoint.trim() || (match.venueName ?? "Lieu à indiquer")} onEdit={() => go(2)} />
                    <Line title="Message du coach" detail={message.trim() || "Aucun"} onEdit={() => go(2)} />
                  </dl>
                  {preview.data.unavailableSelected.length ? <Unavailable names={preview.data.unavailableSelected} /> : null}
                  {late ? <Notice tone="danger">Le rendez-vous est après le début du match ({matchTime}) : change l&apos;heure.</Notice> : null}
                  {blockers.map((blocker) => (
                    <Notice key={blocker} tone="danger">
                      {blocker}
                    </Notice>
                  ))}
                  <p className="px-1 text-sm text-muted">
                    {audience(match.team.name, count)} la {count > 1 ? "recevront" : "recevra"} sur {count > 1 ? "leur" : "son"} accueil.
                    {revision === 0 && left > 0 ? ` ${left} joueur${left > 1 ? "s ne sont pas convoqués" : " n'est pas convoqué"} et ne reçoi${left > 1 ? "vent" : "t"} rien.` : ""}
                  </p>
                </div>
              )}
              {sendError ? <FormMessage tone="danger">{sendError}</FormMessage> : null}
              {syncError ? null : <Foot always>{sendButton}</Foot>}
            </section>
          </div>
        </fieldset>
      )}
    </div>
  );
}

const BACK = "-ml-2 inline-flex min-h-11 w-fit items-center gap-1.5 px-2 text-[15px] font-medium text-muted hover:text-foreground";

function Unavailable({ names }: { names: string[] }) {
  return (
    <Notice tone="warning">
      {joinNames(names)} {names.length > 1 ? "ont indiqué être indisponibles" : "a indiqué être indisponible"}.
    </Notice>
  );
}

function Line({ title, detail, onEdit }: { title: string; detail: string; onEdit: () => void }) {
  return (
    <div className="flex items-center gap-3 py-3">
      <div className="text-reflow min-w-0 flex-1">
        <dt className="text-base font-semibold tracking-[-0.02em] text-foreground">{title}</dt>
        <dd className="line-clamp-2 text-sm text-muted">{detail}</dd>
      </div>
      <button type="button" onClick={onEdit} aria-label={`Modifier : ${title}`} className="min-h-11 px-1 text-[15px] font-medium text-muted hover:text-foreground">
        Modifier
      </button>
    </div>
  );
}

/** Téléphone : le bouton de l'étape flotte au-dessus de la barre du bas. Ordinateur : seul « Envoyer » reste, à sa place. */
function Foot({ note, always, children }: { note?: string; /** Aussi sur ordinateur (dernière étape). */ always?: boolean; children: ReactNode }) {
  return (
    <div className={cn("sticky bottom-[calc(env(safe-area-inset-bottom)+92px)] z-30 flex flex-col gap-2.5 max-lg:surface-glass max-lg:surface-floating rounded-[var(--radius-xl)] max-lg:p-3 lg:static", !always && "lg:hidden")}>
      {note ? <p className="text-center text-sm text-muted">{note}</p> : null}
      {children}
    </div>
  );
}
