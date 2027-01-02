"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { AlertTriangle, Check, ChevronRight, ClipboardList } from "lucide-react";
import { PersonAvatar } from "@/components/ui/Avatar";
import { StatusBadge } from "@/components/ui/Badge";
import { Button, ButtonLink } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import { Notice } from "@/components/ui/Notice";
import { SectionHeader } from "@/components/ui/PageHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/ui/States";
import { Toast } from "@/components/ui/Toast";
import type { ConvocationResponseValue, MatchTeamLifeDto } from "@/lib/api/teamLife";
import { rememberInUrl } from "@/lib/ui/remember-in-url";
import { CountsRow } from "./CountsRow";
import { isAdultTeam } from "@/features/teams/team-groups";
import { displayName } from "@/lib/ui/display-name";
import { availabilitySummary, timeOf } from "./labels";
import { matchChangeText } from "./match-changes";
import { LaundrySheet } from "./LaundrySheet";
import { TeamMatchConflicts } from "./MatchConflicts";
import { isNotCoach } from "./not-coach";
import { RemindBlock, reminderText } from "./RemindBlock";
import { blockedLabel } from "./reminders";
import type { TeamLifeClient } from "./team-life-client";
import { useSay } from "@/lib/ui/tone";

/** Convoqués montrés avant « Voir les n convoqués ». */
const SHOWN = 6;

const RESPONSE: Record<ConvocationResponseValue, { label: string; tone: string }> = {
  PENDING: { label: "En attente", tone: "text-muted" },
  DECLINED: { label: "Refus", tone: "text-danger" },
  CONFIRMED: { label: "Confirmé·e", tone: "text-success" },
};
const ORDER: ConvocationResponseValue[] = ["PENDING", "DECLINED", "CONFIRMED"];

const GROUPS = [
  { key: null, title: "Sans réponse", tone: "text-muted" },
  { key: "UNAVAILABLE", title: "Indisponibles", tone: "text-danger" },
  { key: "UNCERTAIN", title: "Incertains", tone: "text-warning" },
  { key: "AVAILABLE", title: "Disponibles", tone: "text-success" },
] as const;

/**
 * « Préparer le match » : fiche d'un match, pour le coach de l'équipe ou un
 * admin (club : compte ; public : lien personnel). Rien pour les autres
 * (l'API répond 403 → bloc absent). Trois étapes distinctes — disponibilités,
 * convocation, maillots — et un seul bouton noir : celui de l'étape à faire.
 */
export function MatchTeamLifePanel({ client, matchId, timezone, matchHref, tablesHref, onHidden }: { client: TeamLifeClient; matchId: string; timezone: string; /** Adresse de la fiche ; la convocation est `…/convocation`. */ matchHref: string; /** Page Tables, ouverte sur ce match : pour qui peut y désigner quelqu'un. */ tablesHref?: string; /** La personne n'est pas coach de ce match : le bloc reste absent. */ onHidden?: () => void }) {
  const say = useSay();
  const [data, setData] = useState<MatchTeamLifeDto | null>(null);
  const [hidden, setHidden] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [loadedAt, setLoadedAt] = useState(0);
  const [toast, setToast] = useState<{ message: string; tone: "success" | "danger" } | null>(null);
  const [laundryOpen, setLaundryOpen] = useState(false);
  const [showAnswers, setShowAnswers] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const list = useRef<HTMLUListElement>(null);
  const section = useRef<HTMLElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const flash = useCallback((message: string, tone: "success" | "danger" = "success") => {
    clearTimeout(timer.current);
    setToast({ message, tone });
    timer.current = setTimeout(() => setToast(null), 4000);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);

  useEffect(() => {
    let cancelled = false;
    client
      .match(matchId)
      .then((d) => {
        if (cancelled) return;
        setData(d);
        setLoadedAt(Date.now());
        // Retour de la page de convocation : dire ce qui est parti, une seule fois.
        const sent = new URLSearchParams(window.location.search).get("envoi");
        if (!sent) return;
        rememberInUrl({ envoi: null });
        if (sent === "perdu") return flash("Le brouillon n'a pas pu être enregistré : reprends la convocation", "danger");
        flash(sent === "maj" ? "Mise à jour envoyée" : "Convocation envoyée : elle est sur l'accueil de chacun");
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        // Pas coach de cette équipe (403), match sans équipe (409), lien absent : bloc absent.
        if (isNotCoach(err)) {
          setHidden(true);
          onHidden?.();
        } else setLoadError(err instanceof Error ? err.message : "À réessayer dans un instant.");
      });
    return () => {
      cancelled = true;
    };
  }, [client, matchId, onHidden, attempt, flash]);

  // Lien vers ce bloc (`#vie-equipe`) : il n'existait pas encore quand le navigateur l'a cherché.
  const loaded = data !== null;
  useEffect(() => {
    if (loaded && window.location.hash === "#vie-equipe") section.current?.scrollIntoView?.({ block: "start" });
  }, [loaded]);

  if (hidden) return null;
  if (!data) {
    return loadError ? (
      <ErrorState title="Préparation du match indisponible" description={loadError} action={<Button onClick={() => (setLoadError(null), setAttempt((n) => n + 1))}>Réessayer</Button>} />
    ) : (
      <Skeleton className="h-64 w-full rounded-[var(--radius-xl)]" />
    );
  }

  const a = data.availability;
  const conv = data.convocation;
  const sent = conv && conv.revision > 0 ? conv : null;
  const closed = data.matchClosed;
  const change = sent ? matchChangeText(sent, data.match, timezone) : null;
  const changed = change !== null;
  const adults = isAdultTeam(data.match.team.name);
  const they = adults ? "Les joueurs" : "Les familles";
  const assignee = data.laundry.assignee;
  const toUpdate = !closed && (changed || Boolean(sent?.hasUnsentChanges));
  /** L'étape à faire maintenant : la seule en noir. */
  const next = closed || toUpdate ? null : !a.openedAt && !conv ? "availability" : !sent ? "convocation" : sent.counts.pending > 0 && !blockedLabel(sent.reminders, new Date(loadedAt), timezone) ? "remind" : !assignee ? "laundry" : null;
  const convocationHref = `${matchHref}/convocation`;
  /** Le match a bougé : le rendez-vous est à revoir ; sinon, l'aperçu. Sans effet sur ordinateur, où tout est sur la page. */
  const updateHref = `${convocationHref}?etape=${changed ? 2 : 3}`;

  async function openAvailability() {
    setBusy(true);
    setError(null);
    try {
      setData(await client.openAvailability(matchId));
      flash(`Disponibilités demandées : ${they.toLowerCase()} les voient sur leur accueil`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "La demande n'est pas partie. À réessayer.");
    } finally {
      setBusy(false);
    }
  }

  /** Les erreurs remontent au panneau de relance, qui les traduit. */
  async function remind(message?: string) {
    setData(await client.remind(matchId, message));
    flash("Relance envoyée : « Le coach attend ta réponse » s'affiche sur leur accueil");
  }

  const missing = a.roster.filter((r) => r.response === null).map((r) => r.licencie.firstName);
  const pending = sent?.recipients.filter((r) => r.response === "PENDING").map((r) => r.licencie.firstName) ?? [];
  const recipients = [...(sent?.recipients ?? [])].sort((x, y) => ORDER.indexOf(x.response) - ORDER.indexOf(y.response));
  const visible = showAll || recipients.length <= SHOWN + 2 ? recipients : recipients.slice(0, SHOWN);
  const drafted = conv?.draft.licencieIds.length ?? 0;

  return (
    <section ref={section} id="vie-equipe" aria-labelledby="vie-equipe-title" className="flex scroll-mt-24 flex-col gap-3">
      <SectionHeader id="vie-equipe-title" title="Préparer le match" />
      {closed ? <Notice tone="info">Match passé, annulé ou reporté : plus de demande ni de confirmation possible.</Notice> : null}
      <TeamMatchConflicts conflicts={data.conflicts} timezone={timezone} />

      {change ? (
        <Notice
          tone="warning"
          icon={<AlertTriangle />}
          title={change.title}
          action={
            closed ? null : (
              <ButtonLink href={updateHref} variant="primary">
                Mettre à jour la convocation
              </ButtonLink>
            )
          }
        >
          {change.detail}. {they} ont encore l&apos;ancienne version.
        </Notice>
      ) : sent && toUpdate ? (
        <Notice
          tone="info"
          title="Modifications pas encore envoyées"
          action={
            <ButtonLink href={updateHref} variant="primary">
              Vérifier et envoyer
            </ButtonLink>
          }
        >
          {they} voient la version précédente.
        </Notice>
      ) : null}

      <ol className="surface-card divide-y divide-border px-4 sm:px-5">
        <Step number={1} done={Boolean(a.openedAt)} title="Disponibilités" detail={a.openedAt ? availabilitySummary(a.counts) : `${they} répondent depuis leur accueil. Aucune convocation n'est créée à cette étape.`}>
          {!a.openedAt ? (
            closed ? null : (
              <Button className="sm:self-start" variant={next === "availability" ? "primary" : "secondary"} loading={busy} onClick={() => void openAvailability()}>
                Demander les disponibilités
              </Button>
            )
          ) : (
            <>
              <Button aria-expanded={showAnswers} className="self-start" onClick={() => setShowAnswers(!showAnswers)}>
                {showAnswers ? "Masquer les réponses" : "Voir les réponses"}
              </Button>
              {showAnswers ? (
                <dl className="grid gap-3 sm:grid-cols-2">
                  {GROUPS.map((g) => {
                    const names = a.roster.filter((r) => r.response === g.key).map((r) => `${r.licencie.firstName} ${r.licencie.lastName}`);
                    return names.length ? (
                      <div key={g.title}>
                        <dt className={cn("text-sm font-semibold", g.tone)}>{g.title}</dt>
                        <dd className="text-reflow text-[15px] text-foreground">{names.join(", ")}</dd>
                      </div>
                    ) : null;
                  })}
                </dl>
              ) : null}
              {!sent && !closed ? <RemindBlock kind="availability" team={data.match.team.name} text={reminderText("availability", data.match, missing, timezone)} firstNames={missing} reminders={a.reminders} timezone={timezone} onRemind={remind} /> : null}
            </>
          )}
          {error ? <Notice tone="danger" live>{error}</Notice> : null}
        </Step>

        <Step
          number={2}
          done={Boolean(sent)}
          title="Convocation"
          badge={
            sent ? (
              <StatusBadge size="sm" tone="success">
                Envoyée{sent.revision > 1 ? `, mise à jour n° ${sent.revision - 1}` : ""}
              </StatusBadge>
            ) : null
          }
          detail={sent ? null : drafted ? `Brouillon : ${drafted} joueur${drafted > 1 ? "s" : ""} choisi${drafted > 1 ? "s" : ""}. ${they} ne voient rien.` : closed ? "Aucune convocation envoyée" : say("Choisis les joueurs et le rendez-vous, vérifie l'aperçu, puis envoie. Rien ne part avant.", "Choisissez les joueurs et le rendez-vous, vérifiez l'aperçu, puis envoyez. Rien ne part avant.")}
        >
          {sent ? (
            <>
              <CountsRow
                items={[
                  { label: sent.counts.convoked > 1 ? "convoqués" : "convoqué", value: sent.counts.convoked },
                  { label: sent.counts.confirmed > 1 ? "confirmés" : "confirmé", value: sent.counts.confirmed },
                  { label: "refus", value: sent.counts.declined },
                  { label: "en attente", value: sent.counts.pending },
                ]}
              />
              {closed ? null : <RemindBlock kind="convocation" team={data.match.team.name} text={reminderText("convocation", data.match, pending, timezone)} firstNames={pending} reminders={sent.reminders} timezone={timezone} onRemind={remind} primary={next === "remind"} />}
              {sent.sent?.meetingAt || sent.sent?.coachMessage ? (
                <div className="text-reflow border-t border-border pt-4">
                  {sent.sent.meetingAt ? (
                    <p className="text-base font-semibold tracking-[-0.02em] text-foreground">
                      Rendez-vous à {timeOf(sent.sent.meetingAt, timezone)}
                      {sent.sent.meetingPoint ? `, ${displayName(sent.sent.meetingPoint)}` : ""}
                    </p>
                  ) : null}
                  {sent.sent.coachMessage ? <p className="whitespace-pre-line text-sm text-muted">«&nbsp;{sent.sent.coachMessage}&nbsp;»</p> : null}
                </div>
              ) : null}
              <ul ref={list} tabIndex={-1} aria-label="Joueurs convoqués" className="outline-none divide-y divide-border border-t border-border">
                {visible.map((r) => (
                  <li key={r.licencie.id} className="flex items-center gap-3 py-2.5">
                    <PersonAvatar name={`${r.licencie.firstName} ${r.licencie.lastName}`} src={r.licencie.photoUrl} size="sm" />
                    <span className="text-reflow min-w-0 flex-1 text-[15px] font-semibold tracking-[-0.02em] text-foreground">
                      {r.licencie.firstName} {r.licencie.lastName}
                    </span>
                    <span className={cn("shrink-0 text-sm font-semibold", RESPONSE[r.response].tone)}>{RESPONSE[r.response].label}</span>
                  </li>
                ))}
              </ul>
              {visible.length < recipients.length ? (
                <button type="button" onClick={() => (setShowAll(true), list.current?.focus({ preventScroll: true }))} className="min-h-11 text-[15px] font-medium text-muted hover:text-foreground">
                  Voir les {recipients.length} convoqués
                </button>
              ) : null}
              {closed || toUpdate ? null : <ButtonLink href={convocationHref} className="sm:self-start">Modifier la convocation</ButtonLink>}
            </>
          ) : closed ? null : (
            <ButtonLink href={convocationHref} variant={next === "convocation" ? "primary" : "secondary"} size="lg" className="sm:self-start">
              {drafted ? "Continuer la convocation" : "Préparer la convocation"}
            </ButtonLink>
          )}
        </Step>

        <Step
          number={3}
          done={Boolean(assignee)}
          title="Maillots"
          detail={
            assignee ? (
              <>
                <span className="block text-base font-semibold text-foreground">{assignee.label}</span>
                {assignee.seasonCount <= 1 ? "1er lavage cette saison" : `${assignee.seasonCount}e lavage cette saison`}
                {assignee.seenAt ? ", a vu l'information" : ""}
              </>
            ) : closed ? (
              "Lavage non attribué"
            ) : (
              "Lavage à attribuer. La personne choisie le voit sur son accueil, et dans sa convocation si elle n'est pas encore envoyée."
            )
          }
        >
          {closed ? null : (
            <Button className="sm:self-start" variant={next === "laundry" ? "primary" : "secondary"} onClick={() => setLaundryOpen(true)}>
              {assignee ? "Changer" : (adults ? "Choisir un joueur" : "Choisir une famille")}
            </Button>
          )}
        </Step>
        {/* Sans numéro : la table se tient à domicile seulement, et sur sa propre page. */}
        {tablesHref && data.match.isHome && !closed ? (
          <li>
            <Link href={tablesHref} className="row-link flex min-h-16 items-center gap-3.5 py-3.5">
              <span aria-hidden className="inline-flex size-7 shrink-0 items-center justify-center text-muted [&_svg]:size-5 [&_svg]:stroke-[1.6]">
                <ClipboardList />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-lg font-semibold leading-7 tracking-[-0.024em] text-foreground">Table de marque</span>
                <span className="text-reflow block text-sm text-muted">Voir et compléter les postes de ce match</span>
              </span>
              <ChevronRight aria-hidden strokeWidth={1.75} className="row-chevron size-4 shrink-0 text-subtle" />
            </Link>
          </li>
        ) : null}
      </ol>

      {laundryOpen ? (
        <LaundrySheet
          client={client}
          matchId={matchId}
          current={assignee}
          adults={adults}
          onClose={() => setLaundryOpen(false)}
          onSaved={(laundry) => {
            setData((d) => (d ? { ...d, laundry } : d));
            flash(laundry.assignee ? `Maillots : ${laundry.assignee.label}` : "Maillots : plus personne n'est désigné");
          }}
        />
      ) : null}
      {toast ? <Toast message={toast.message} tone={toast.tone} /> : null}
    </section>
  );
}

function Step({ number, done, title, detail, badge, children }: { number: number; done: boolean; title: string; detail: ReactNode; badge?: ReactNode; children: ReactNode }) {
  return (
    <li className="flex flex-col gap-4 py-5">
      <div className="flex items-start gap-3.5">
        <span className={cn("type-numeric inline-flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold", done ? "bg-foreground text-surface-raised" : "bg-surface-sunken text-foreground")}>
          {done ? <Check aria-hidden className="size-4" /> : number}
          {done ? <span className="sr-only">Fait</span> : null}
        </span>
        <div className="text-reflow min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <h3 className="text-lg font-semibold leading-7 tracking-[-0.024em] text-foreground">{title}</h3>
            {badge}
          </div>
          {detail ? <div className="text-sm text-muted">{detail}</div> : null}
        </div>
      </div>
      {children}
    </li>
  );
}
