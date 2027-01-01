"use client";

import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { CalendarClock, ChevronDown, ChevronRight } from "lucide-react";
import { StatusBadge } from "@/components/ui/Badge";
import { Button, ButtonLink } from "@/components/ui/Button";
import { ChoiceSegments } from "@/components/ui/ChoiceSegments";
import { DataList } from "@/components/ui/DataList";
import { FilterBar } from "@/components/ui/FilterBar";
import { FilterOptions } from "@/components/ui/FilterOptions";
import { Notice } from "@/components/ui/Notice";
import { SectionHeader } from "@/components/ui/PageHeader";
import { EmptyState } from "@/components/ui/States";
import { cn } from "@/components/ui/cn";
import { against } from "@/lib/ui/against";
import { displayName } from "@/lib/ui/display-name";
import { rememberInUrl } from "@/lib/ui/remember-in-url";
import type { DerogationListItemDto, RespondToDerogationDto, RespondToDerogationResultDto } from "@/lib/api/derogations";
import { RespondToDerogationAction } from "@/features/derogations/RespondToDerogationAction";
import {
  acceptedSentence,
  awaitsAnswer,
  changesKnown,
  derogationStage,
  derogationTitle,
  derogationVerdict,
  describeRequestedChanges,
  etatTone,
  groupDerogationsByMatch,
  hasDerogationDetail,
  isRetainedSchedule,
  leadingDerogation,
  longDay,
  officialSchedule,
  parisSlot,
  requestedSchedule,
  supersededBy,
  type DerogationMatchGroup,
  type DerogationStage,
  type DerogationVerdict,
} from "./derogation-groups";
import { DerogationResponseNotice } from "./DerogationResponseNotice";

/** Heure française partout (demande du club, 2026-09-27) : jamais le fuseau du serveur ou du navigateur. */
function formatDateTime(value: string | null | undefined): string {
  return value ? new Date(value).toLocaleString("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) : "Inconnue";
}

/** La plage de 2 h COMPLÈTE du match déjà prévu (demande du club, 2026-09-26) : l'alerte explique elle-même le conflit. */
function conflictText(derogation: DerogationListItemDto): string | null {
  const conflict = derogation.scheduleConflict;
  if (!conflict) return null;
  const end = parisSlot(new Date(Date.parse(conflict.matchDatetime) + 2 * 3_600_000).toISOString())!.time;
  return `Un match est déjà prévu : ${conflict.teamName ?? "une équipe du club"} ${against(true, conflict.opponentName)} (rencontre ${conflict.numero ?? "sans numéro"}), ${officialSchedule(conflict.matchDatetime)!.toLowerCase()} à ${end}${conflict.venueLabel ? `, ${displayName(conflict.venueLabel)}` : ""}`;
}

/**
 * `demandeur` ("Domicile"/"Visiteur") est un jargon FBI relatif à CETTE
 * rencontre précise, jamais toujours "notre équipe" — demande du club,
 * 2026-09-27 : "c ecrit demandeur domicile mais je sais pas cest qui qui
 * joue à domicile" (ex. rencontre 9538 : Montpellier est domicile, Sète
 * est visiteur — "Domicile" y désigne donc Montpellier). Résolu vers le
 * nom réel via `domicile`/`visiteur` (mêmes champs bruts FBI que la page
 * de détail), jamais deviné : `null` si le libellé FBI n'est ni
 * "Domicile" ni "Visiteur" (valeur imprévue) ou si le nom correspondant
 * n'a pas pu être lu.
 */
function resolveDemandeurTeam(derogation: Pick<DerogationListItemDto, "demandeur" | "domicile" | "visiteur">): string | null {
  if (derogation.demandeur === "Domicile") return derogation.domicile;
  if (derogation.demandeur === "Visiteur") return derogation.visiteur;
  return null;
}

const ALL = "";
const CONFLICTS = "conflits";

/**
 * Dérogations officielles connues du club, une carte ou une ligne par match, historique complet à l'intérieur (retour du
 * club, 2026-10-07). Deux vues, un filtre : conflits, puis les états FBI réellement présents, jamais un libellé deviné.
 * Partagée avec l'espace licencié (`informal`), d'où des paramètres d'adresse à elle : la page en a d'autres.
 */
export function DerogationsList({
  clubId,
  derogations,
  matchBasePath,
  readOnly = false,
  informal = false,
  respond,
  onChanged,
  action,
  notice,
}: {
  /** Requis pour répondre à une dérogation — absent en lecture seule. */
  clubId?: string;
  derogations: DerogationListItemDto[];
  /** Préfixe des liens vers la fiche match (`/c/{slug}/matchs` ou `/public/{slug}/matchs`). */
  matchBasePath: string;
  /** Consultation seule : une écriture FBI exige un droit que l'API revérifie. */
  readOnly?: boolean;
  /** Espace licencié : on tutoie. */
  informal?: boolean;
  /** Espace public, coordinateur / admin (2026-10-02) : accepter / refuser via le lien personnel. */
  respond?: (derogationId: string, body: RespondToDerogationDto) => Promise<RespondToDerogationResultDto>;
  /** Espace public : la liste vient du navigateur, à recharger après une réponse. */
  onChanged?: () => void;
  /** À droite du filtre : « Vérifier sur FBI ». */
  action?: ReactNode;
  /** Où en est cette action, sous la barre. */
  notice?: ReactNode;
}) {
  const params = useSearchParams();
  const pathname = usePathname();
  // Instant de référence « match passé / à venir », figé au montage.
  const [now] = useState(() => Date.now());
  const archives = params.get("fbi") === "archives";
  const allGroups = useMemo(() => groupDerogationsByMatch(derogations), [derogations]);
  const hasConflict = (group: DerogationMatchGroup) => group.derogations.some((d) => d.scheduleConflict);
  // Un match passé est archivé (retour du club, 2026-10-08), sauf s'il attend encore une réponse du club.
  const groups = allGroups.filter((group) => !group.actionRequired && isPast(group, now) === archives || (group.actionRequired && !archives));

  const states = new Map<string, number>();
  for (const group of groups) for (const etat of new Set(group.derogations.map((d) => d.etat).filter((e): e is string => Boolean(e)))) states.set(etat, (states.get(etat) ?? 0) + 1);
  const options = [
    { value: ALL, label: "Toutes", count: groups.length },
    { value: CONFLICTS, label: "Conflits", count: groups.filter(hasConflict).length },
    // Ordre alphabétique : FBI ne dit pas lequel compte le plus.
    ...[...states].sort(([a], [b]) => a.localeCompare(b, "fr")).map(([etat, count]) => ({ value: etat, label: etat, count })),
  ];
  const filter = options.find((o) => o.value === (params.get("etatfbi") ?? ALL)) ?? options[0]!;
  const shown = filter.value === ALL ? groups : filter.value === CONFLICTS ? groups.filter(hasConflict) : groups.filter((group) => group.derogations.some((d) => d.etat === filter.value));
  const choose = (value: string) => rememberInUrl({ etatfbi: value || null });
  const reset = new URLSearchParams(params.toString());
  reset.delete("etatfbi");

  const stages: { key: DerogationStage; title: string }[] = [
    { key: "answer", title: informal ? "On attend ta réponse" : "On attend votre réponse" },
    { key: "waiting", title: "En attente de l'adversaire ou de la FFBB" },
    { key: "done", title: "Terminées" },
  ];
  const responder = { clubId, readOnly, respond, onChanged };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-start">
        <ChoiceSegments
          label="Période"
          value={archives ? "archives" : "active"}
          onChange={(next) => rememberInUrl({ fbi: next === "archives" ? "archives" : null, etatfbi: null })}
          className="md:w-[17rem]"
          items={[
            { value: "active", label: "En cours" },
            { value: "archives", label: "Archives" },
          ]}
        />
        <div className="min-w-0 md:flex-1">
          <FilterBar label={filter.label} resetHref={filter.value === ALL ? null : `${pathname}${reset.size ? `?${reset}` : ""}`} add={action}>
            {(close) => (
              <FilterOptions
                label="État"
                value={filter.value}
                options={options}
                onDone={close}
            onChange={(value) => choose(value)}
              />
            )}
          </FilterBar>
        </div>
      </div>

      {notice}

      {shown.length === 0 ? (
        <EmptyState
          compact={derogations.length > 0}
          icon={<CalendarClock />}
          title={filter.value === CONFLICTS ? "Aucun conflit de créneau" : filter.value !== ALL ? "Aucune dérogation dans cet état" : archives ? "Aucune dérogation archivée" : derogations.length ? "Aucune dérogation en cours" : "Aucune dérogation connue"}
          description={
            filter.value !== ALL
              ? "Les autres sont masquées par le filtre."
              : archives
                ? "Les dérogations des matchs passés arrivent ici."
                : derogations.length
                  ? "Celles des matchs passés sont dans les archives."
                  : readOnly
                    ? "Aucune demande de dérogation n'a encore été lue sur FBI pour ce club."
                    : "Les demandes apparaissent après une lecture de FBI, faite chaque jour."
          }
          action={filter.value !== ALL ? <Button onClick={() => choose(ALL)}>Tout afficher</Button> : undefined}
        />
      ) : null}

      {stages.map((stage) => {
        const list = shown.filter((group) => derogationStage(group) === stage.key);
        if (list.length === 0) return null;
        return (
          <section key={stage.key} aria-labelledby={`fbi-${stage.key}`} className="flex flex-col gap-3">
            <SectionHeader id={`fbi-${stage.key}`} title={stage.title} className="px-1" action={<span className="type-numeric text-sm text-muted">{stage.key === "answer" ? list.reduce((n, group) => n + group.derogations.filter(awaitsAnswer).length, 0) : list.length}</span>} />
            {/* Réponse en route : la même carte, boutons bloqués, pour la retrouver. */}
            {list
              .filter((group) => group.actionRequired)
              .map((group) => (
                <ToAnswer key={group.key} group={group} matchBasePath={matchBasePath} {...responder} />
              ))}
            {list.some((group) => !group.actionRequired) ? (
              <ul className="surface-card divide-y divide-border px-5">
                {list.filter((group) => !group.actionRequired).map((group) => (
                  <li key={group.key}>
                    <MatchLine group={group} matchBasePath={matchBasePath} />
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}

const isPast = (group: DerogationMatchGroup, now: number): boolean => (group.match.matchDatetime ? Date.parse(group.match.matchDatetime) < now : false);

const VERDICT_TEXT: Record<Exclude<DerogationVerdict["kind"], "action_required">, string> = {
  pending: "Réponse de l'adversaire ou de la FFBB attendue. L'horaire officiel ne change pas d'ici là.",
  accepted_current: "Acceptée : le match se joue à l'horaire officiel.",
  all_refused: "Refusée : l'horaire n'a pas changé.",
  settled: "Plus rien en attente. L'horaire en vigueur est l'horaire officiel.",
};

interface ResponderProps {
  clubId?: string;
  readOnly: boolean;
  respond?: (derogationId: string, body: RespondToDerogationDto) => Promise<RespondToDerogationResultDto>;
  onChanged?: () => void;
}

const FOLD = "flex min-h-11 cursor-pointer list-none items-center gap-1.5 text-[15px] font-medium text-muted hover:text-foreground [&::-webkit-details-marker]:hidden";

/** « Aujourd'hui » barré → « Demandé ». Ce que FBI ne dit pas n'est pas inventé. */
function Change({ derogation }: { derogation: DerogationListItemDto }) {
  const requested = requestedSchedule(derogation);
  return (
    <dl className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
      <div className="text-reflow min-w-0">
        <dt className="text-sm text-muted">Aujourd&apos;hui</dt>
        <dd className={cn("type-numeric text-base font-semibold leading-snug tracking-[-0.02em]", requested.schedule ? "text-muted line-through" : "text-foreground")}>{officialSchedule(derogation.matchDatetime) ?? "Date inconnue"}</dd>
        {derogation.venueLabel ? <dd className="text-sm text-muted">{displayName(derogation.venueLabel)}</dd> : null}
      </div>
      <ChevronRight aria-hidden className="size-[18px] text-muted" />
      <div className="text-reflow min-w-0">
        <dt className="text-sm text-muted">Demandé</dt>
        <dd className="type-numeric text-base font-semibold leading-snug tracking-[-0.02em] text-foreground">{requested.schedule ?? changesText(derogation)}</dd>
        {requested.notes.length ? <dd className="text-sm text-muted">{requested.notes.join(", ")}</dd> : null}
      </div>
    </dl>
  );
}

/** Un match qui attend la réponse du club : tout ce qu'il faut pour décider, sans rien ouvrir. */
function ToAnswer({ group, matchBasePath, clubId, readOnly, respond, onChanged }: ResponderProps & { group: DerogationMatchGroup; matchBasePath: string }) {
  const title = derogationTitle(group.match);
  const history = group.derogations.filter((d) => !d.actionRequired);
  return (
    <article aria-label={title} className="surface-card @container flex flex-col gap-4 p-5 sm:p-6">
      <Link href={`${matchBasePath}/${group.match.matchId}`} className="row-link flex items-start gap-3">
        <div className="text-reflow min-w-0 flex-1">
          <h3 className="text-[19px] font-semibold leading-snug tracking-[-0.03em] text-foreground">{title}</h3>
          <span className="block text-sm text-muted">Rencontre {group.match.numero ?? "sans numéro"}</span>
        </div>
        <ChevronRight aria-hidden strokeWidth={1.75} className="row-chevron mt-1 size-[18px] shrink-0 text-subtle" />
      </Link>
      {group.derogations
        .filter((d) => d.actionRequired)
        .map((derogation) => {
          const conflict = conflictText(derogation);
          const { response } = derogation;
          return (
            <div key={derogation.id} className="flex flex-col gap-4">
              <div className="grid gap-4 @3xl:grid-cols-[minmax(0,1fr)_260px] @3xl:items-center @3xl:gap-8">
                <div className="flex min-w-0 flex-col gap-3">
                  <Change derogation={derogation} />
                  {derogation.motif ? <p className="text-reflow text-[15px] text-foreground">«&nbsp;{derogation.motif}&nbsp;»</p> : null}
                  <p className="text-reflow text-sm text-muted">{deposit(derogation)}</p>
                  {conflict ? <Notice tone="warning">{conflict}</Notice> : null}
                  {response ? <DerogationResponseNotice response={response} /> : null}
                </div>
                {!readOnly && derogation.id && (respond || clubId) ? (
                  <RespondToDerogationAction
                    // Suivi relu : la réponse est à redonner, ou déjà en route. On repart de ce que dit la liste.
                    key={`${response?.state}|${response?.answeredAt}`}
                    clubId={clubId}
                    derogationId={derogation.id}
                    title={title}
                    outcome={acceptedSentence(title, derogation)}
                    warning={conflict}
                    submit={respond ? (body) => respond(derogation.id, body) : undefined}
                    // Un second envoi pour le même match est refusé par l'API tant que le premier n'est pas passé.
                    locked={response?.state === "waiting" || response?.state === "sent"}
                    onChanged={onChanged}
                  />
                ) : null}
              </div>
              <details className="group border-t border-border pt-2">
                <summary className={FOLD}>
                  Tous les détails
                  <ChevronDown aria-hidden className="size-4 transition-transform group-open:rotate-180" />
                </summary>
                <div className="pt-3">
                  <DerogationDetails derogation={derogation} />
                </div>
              </details>
            </div>
          );
        })}
      {history.length ? <History group={group} list={history} /> : null}
    </article>
  );
}

/** Un match où rien n'est à faire : une ligne, qui s'ouvre sur sa situation et son historique. */
function MatchLine({ group, matchBasePath }: { group: DerogationMatchGroup; matchBasePath: string }) {
  const { match, derogations } = group;
  const title = derogationTitle(match);
  const verdict = derogationVerdict(group).kind;
  const last = leadingDerogation(group);
  const conflict = derogations.some((d) => d.scheduleConflict);
  const requested = requestedSchedule(last).schedule;
  return (
    <details className="group">
      <summary className="@container cursor-pointer list-none py-4 [&::-webkit-details-marker]:hidden">
        <span className="flex items-center gap-4">
          <span className="grid min-w-0 flex-1 gap-x-6 gap-y-1 @3xl:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_auto] @3xl:items-center">
            <span className="text-reflow min-w-0">
              <span className="block text-base font-semibold tracking-[-0.02em] text-foreground">{title}</span>
              <span className="block text-sm text-muted">Rencontre {match.numero ?? "sans numéro"}</span>
            </span>
            <span className="type-numeric text-reflow text-[15px] text-foreground">
              {requested && verdict === "pending" ? (
                <>
                  <s className="text-muted">{officialSchedule(match.matchDatetime) ?? "Date inconnue"}</s> <ChevronRight aria-label="vers" className="inline size-3.5 text-subtle" /> <b className="font-semibold">{requested}</b>
                </>
              ) : (
                (officialSchedule(match.matchDatetime) ?? "Date inconnue")
              )}
              {/* Salle ou inversion : la ligne fermée dit aussi ce qui est demandé. */}
              {verdict === "pending" && !requested ? <span className="block text-sm text-muted">{changesText(last)}</span> : null}
              {conflict ? <span className="block text-sm font-medium text-warning">Un match est déjà prévu à cette heure</span> : null}
            </span>
            <StatusBadge size="sm" tone={etatTone(last.etat)}>
              {last.etat ?? "État inconnu"}
            </StatusBadge>
          </span>
          <ChevronDown aria-hidden className="size-[18px] shrink-0 text-subtle transition-transform group-open:rotate-180" />
        </span>
      </summary>
      <div className="flex flex-col gap-4 pb-5">
        <p className="text-reflow text-[15px] text-foreground">{verdict === "action_required" ? null : VERDICT_TEXT[verdict]}</p>
        <History group={group} list={derogations} />
        <ButtonLink href={`${matchBasePath}/${match.matchId}`} className="self-start" aria-label={`Ouvrir le match ${title}`}>
          Ouvrir le match
        </ButtonLink>
      </div>
    </details>
  );
}

function History({ group, list }: { group: DerogationMatchGroup; list: DerogationListItemDto[] }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-semibold text-muted">{group.derogations.length === 1 ? "La dérogation" : `Historique : ${group.derogations.length} dérogations`}</p>
      <ol className="divide-y divide-border rounded-[var(--radius-md)] bg-surface-sunken px-4" aria-label="Historique des dérogations de ce match">
        {list.map((derogation) => (
          <li key={derogation.id}>
            <DerogationEntry derogation={derogation} replacedOn={isRetainedSchedule(derogation) ? null : supersededBy(derogation, group.derogations)} />
          </li>
        ))}
      </ol>
    </div>
  );
}

function changesText(derogation: DerogationListItemDto): string {
  const changes = describeRequestedChanges(derogation);
  if (changes.length > 0) return changes.join(", ");
  if (!hasDerogationDetail(derogation)) return "Détail non récupéré sur FBI";
  return changesKnown(derogation) ? "Aucun changement coché sur FBI" : "Changement non précisé";
}

function deposit(derogation: DerogationListItemDto): string {
  const requester = resolveDemandeurTeam(derogation) ?? derogation.demandeur;
  return `${derogation.dateDepot ? `Déposée le ${longDay(derogation.dateDepot)?.toLowerCase() ?? derogation.dateDepot}` : "Date de dépôt inconnue"}${requester ? ` par ${displayName(requester)}` : ""}`;
}

function DerogationEntry({ derogation, replacedOn }: { derogation: DerogationListItemDto; /** Date de dépôt de la dérogation acceptée plus récente qui l'a remplacée. */ replacedOn: string | null }) {
  const conflict = conflictText(derogation);
  return (
    <details className="group/entry">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 py-3 [&::-webkit-details-marker]:hidden">
        <span className="text-reflow min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-4">
            <StatusBadge tone={etatTone(derogation.etat)} size="sm">
              {derogation.etat ?? "État inconnu"}
            </StatusBadge>
            {isRetainedSchedule(derogation) ? (
              <StatusBadge tone="success" size="sm">
                Horaire retenu
              </StatusBadge>
            ) : replacedOn ? (
              <StatusBadge size="sm">Remplacée le {replacedOn.split(" ")[0]}</StatusBadge>
            ) : null}
          </span>
          <span className="mt-1 block text-[15px] font-semibold text-foreground">{changesText(derogation)}</span>
          <span className="block text-sm text-muted">
            {deposit(derogation)}
            {derogation.motif ? `, «\u00a0${derogation.motif}\u00a0»` : ""}
          </span>
          {conflict ? <span className="mt-1 block text-sm font-medium text-warning">{conflict}</span> : null}
        </span>
        <ChevronDown aria-hidden className="size-4 shrink-0 text-subtle transition-transform group-open/entry:rotate-180" />
      </summary>
      <div className="border-t border-border py-4">
        <DerogationDetails derogation={derogation} />
      </div>
    </details>
  );
}

function DerogationDetails({ derogation }: { derogation: DerogationListItemDto }) {
  const demandeurTeam = resolveDemandeurTeam(derogation);
  return (
    <div className="flex flex-col gap-5">
      {!hasDerogationDetail(derogation) ? (
        <Notice tone="info">
          Le détail de cette dérogation (demandeur, motif, horaire demandé, réponse) n&apos;a pas été récupéré sur FBI : seules les informations du tableau des dérogations sont connues.
        </Notice>
      ) : null}

      <DataList
        columns={3}
        items={[
          { label: "État", value: derogation.etat ?? "—" },
          { label: "Demandeur", value: `${derogation.demandeur ?? "—"}${demandeurTeam ? ` (${demandeurTeam})` : ""}` },
          { label: "Date de dépôt", value: derogation.dateDepot ?? "—" },
          { label: "Changements demandés", value: changesText(derogation), span: 2 },
          { label: "Rencontre du", value: derogation.dateRencontre ?? "—" },
          { label: "Motif de la demande", value: derogation.motif ?? "—", span: 2 },
          { label: "Dernière vérification", value: formatDateTime(derogation.checkedAt) },
        ]}
      />

      {derogation.adversaire || derogation.dateReponse || derogation.acceptation || derogation.motifRefus ? (
        <div className="flex flex-col gap-3 border-t border-border pt-4">
          <p className="type-eyebrow">Réponse de l&apos;adversaire</p>
          <DataList
            items={[
              { label: "Adversaire", value: derogation.adversaire ?? "—" },
              { label: "Date de réponse", value: derogation.dateReponse ?? "—" },
              { label: "Acceptation", value: derogation.acceptation ?? "—" },
              { label: "Motif de refus", value: derogation.motifRefus ?? "—" },
            ]}
          />
        </div>
      ) : null}
    </div>
  );
}
