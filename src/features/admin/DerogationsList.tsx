"use client";

import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, BellRing, CalendarClock, CheckCircle2, ChevronDown, Clock3 } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/Badge";
import { DataList } from "@/components/ui/DataList";
import { EmptyState } from "@/components/ui/States";
import { Notice } from "@/components/ui/Notice";
import { cn } from "@/components/ui/cn";
import type { DerogationListItemDto, RespondToDerogationDto, RespondToDerogationResultDto } from "@/lib/api/derogations";
import { RespondToDerogationAction } from "@/features/derogations/RespondToDerogationAction";
import { changesKnown, derogationStage, derogationVerdict, describeRequestedChanges, etatTone, groupDerogationsByMatch, hasDerogationDetail, isRetainedSchedule, requestedSchedule, supersededBy, type DerogationMatchGroup, type DerogationStage, type DerogationVerdict } from "./derogation-groups";
import { DerogationResponseNotice } from "./DerogationResponseNotice";

// `timeZone: "Europe/Paris"` explicite partout ci-dessous — jamais le
// fuseau ambiant du runtime (UTC côté rendu serveur Vercel, potentiellement
// différent aussi côté navigateur) : demande du club, 2026-09-27,
// "elle est a 18h sur notre outil" alors que FBI/FFBB disent 20h pour la
// MÊME rencontre — `match_datetime` était pourtant déjà stocké juste en
// UTC, seul l'affichage oubliait de reconvertir en heure française. Le
// basket géré ici n'existe qu'en France : toujours Europe/Paris.
function formatDateTime(value: string | null | undefined): string {
  return value ? new Date(value).toLocaleString("fr-FR", { timeZone: "Europe/Paris" }) : "—";
}

/**
 * "en prenant le créneau du match de 15h" (demande du club, 2026-09-26) —
 * affiche la plage 2h COMPLÈTE du match déjà prévu, jamais juste son heure
 * de début, pour que l'alerte explique elle-même pourquoi il y a conflit.
 */
function formatSlotRange(matchDatetimeIso: string): string {
  const start = new Date(matchDatetimeIso);
  const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);
  const dateLabel = start.toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" });
  const startLabel = start.toLocaleTimeString("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" });
  const endLabel = end.toLocaleTimeString("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" });
  return `le ${dateLabel} de ${startLabel} à ${endLabel}`;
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

/**
 * "sur la page dérogation met moi un filtre avec des boutons pour choisir
 * par état" — les boutons sont générés DYNAMIQUEMENT à partir des `etat`
 * réellement présents dans la liste reçue de ball-manager-back (jamais un
 * libellé FBI deviné/codé en dur : voir docs/FBI.md côté ball-manager-back,
 * les vraies valeurs — "En Cours", "Acceptée par...", "Refusée" — ne sont
 * connues qu'à l'exécution). Filtre 100% client (la liste complète est déjà
 * chargée), aucun aller-retour serveur par clic.
 */
export function DerogationsList({
  clubId,
  derogations,
  matchBasePath,
  readOnly = false,
  respond,
  onChanged,
}: {
  /** Requis pour répondre à une dérogation — absent en lecture seule. */
  clubId?: string;
  derogations: DerogationListItemDto[];
  /** Préfixe des liens vers la fiche match (`/c/{slug}/matchs` ou `/public/{slug}/matchs`). */
  matchBasePath: string;
  /**
   * Espace public (licencié admin reconnu par lien personnel, retour du
   * club, 2026-10-01) : consultation uniquement, jamais d'accepter/refuser
   * — une écriture FBI exige une vraie session club_admin.
   */
  readOnly?: boolean;
  /** Espace public, coordinateur / admin (2026-10-02) : accepter / refuser via le lien personnel. */
  respond?: (derogationId: string, body: RespondToDerogationDto) => Promise<RespondToDerogationResultDto>;
  /** Espace public : la liste vient du navigateur, à recharger après une réponse. */
  onChanged?: () => void;
}) {
  const CONFLICTS = "__conflits__";
  const [selectedEtat, setSelectedEtat] = useState<string | null>(null);
  // Matchs passés archivés (retour du club, 2026-10-08) : masqués par défaut.
  const [showArchives, setShowArchives] = useState(false);
  // Instant de référence "match passé / à venir", figé au montage.
  const [now] = useState(() => Date.now());

  // Une carte par match, historique complet à l'intérieur (retour du club, 2026-10-07).
  const allGroups = useMemo(() => groupDerogationsByMatch(derogations), [derogations]);
  const isPast = (group: DerogationMatchGroup) => (group.match.matchDatetime ? Date.parse(group.match.matchDatetime) < now : false);
  const archivedCount = allGroups.filter(isPast).length;
  // Une dérogation qui attend la réponse du club n'est jamais archivée.
  const groups = allGroups.filter((group) => (showArchives ? isPast(group) && !group.actionRequired : !isPast(group) || group.actionRequired));

  // Filtre par état : compte les MATCHS ayant au moins une dérogation dans cet état.
  const etatCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const group of groups) {
      for (const etat of new Set(group.derogations.map((d) => d.etat).filter((e): e is string => Boolean(e)))) {
        counts.set(etat, (counts.get(etat) ?? 0) + 1);
      }
    }
    // Tri alphabétique — pas d'ordre de priorité FBI connu/confirmé, jamais deviné.
    return Array.from(counts.entries()).sort(([a], [b]) => a.localeCompare(b, "fr"));
  }, [groups]);

  // Conflits de créneau (retour du club, 2026-10-08 : "un filtre conflits pour voir les conflits").
  const hasConflict = (group: DerogationMatchGroup) => group.derogations.some((d) => d.scheduleConflict);
  const conflictCount = groups.filter(hasConflict).length;

  const filtered =
    selectedEtat === null
      ? groups
      : selectedEtat === CONFLICTS
        ? groups.filter(hasConflict)
        : groups.filter((group) => group.derogations.some((d) => d.etat === selectedEtat));

  if (derogations.length === 0) {
    return (
      <EmptyState
        icon={<CalendarClock />}
        title="Aucune dérogation connue"
        description={
          readOnly
            ? "Aucune demande de dérogation n'a encore été récupérée depuis FBI pour ce club."
            : "Les demandes de dérogation apparaîtront après une vérification globale, à lancer depuis Intégrations → FBI."
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div role="group" aria-label="Période" className="flex gap-1.5">
        <FilterButton active={!showArchives} onClick={() => { setShowArchives(false); setSelectedEtat(null); }} count={allGroups.length - archivedCount}>
          À venir
        </FilterButton>
        <FilterButton active={showArchives} onClick={() => { setShowArchives(true); setSelectedEtat(null); }} count={archivedCount}>
          Archives (matchs passés)
        </FilterButton>
      </div>
      <div role="group" aria-label="Filtrer par état" className="scrollbar-none -mx-4 flex gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
        <FilterButton active={selectedEtat === null} onClick={() => setSelectedEtat(null)} count={groups.length}>
          Tous les matchs
        </FilterButton>
        <FilterButton active={selectedEtat === CONFLICTS} onClick={() => setSelectedEtat(CONFLICTS)} count={conflictCount}>
          Conflits
        </FilterButton>
        {etatCounts.map(([etat, count]) => (
          <FilterButton key={etat} active={selectedEtat === etat} onClick={() => setSelectedEtat(etat)} count={count}>
            {etat}
          </FilterButton>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title={selectedEtat === CONFLICTS ? "Aucun conflit de créneau" : showArchives ? "Aucun match passé pour ce filtre" : "Aucun match à venir pour ce filtre"}
          description={showArchives ? "Un autre filtre peut donner des résultats." : "Un autre filtre peut donner des résultats. Les matchs passés sont dans les archives."}
          compact
        />
      ) : (
        <div className="flex flex-col gap-7">
          {STAGES.map((stage) => {
            const list = filtered.filter((group) => derogationStage(group) === stage.key);
            if (list.length === 0) return null;
            return (
              <section key={stage.key} className="flex flex-col gap-3">
                <h2 className="type-section flex items-center gap-2 text-foreground">
                  {stage.icon}
                  {stage.title}
                  <span className="type-numeric text-sm text-muted">{list.length}</span>
                </h2>
                <ul className="flex flex-col gap-3">
                  {list.map((group) => (
                    <li key={group.key}>
                      <MatchDerogationsCard group={group} now={now} matchBasePath={matchBasePath} clubId={clubId} readOnly={readOnly} respond={respond} onChanged={onChanged} />
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

const STAGES: { key: DerogationStage; title: string; icon: ReactNode }[] = [
  { key: "answer", title: "À répondre", icon: <BellRing aria-hidden className="size-4 text-warning" /> },
  { key: "waiting", title: "En attente d'une réponse", icon: <Clock3 aria-hidden className="size-4 text-info" /> },
  { key: "done", title: "Terminées", icon: <CheckCircle2 aria-hidden className="size-4 text-success" /> },
];

/** "Samedi 26 septembre 2026 à 17h30" — heure française, sans secondes. */
function formatOfficialSchedule(iso: string): string {
  const value = new Date(iso);
  const day = value.toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const time = value.toLocaleTimeString("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" }).replace(":", "h");
  return `${day.charAt(0).toUpperCase()}${day.slice(1)} à ${time}`;
}

const VERDICT_TEXT: Record<Exclude<DerogationVerdict["kind"], "action_required">, string> = {
  pending: "Demande en cours : réponse de l'adversaire ou de l'organisme dirigeant attendue. L'horaire officiel ne change pas tant qu'elle n'est pas acceptée.",
  accepted_current: "Dérogation acceptée : le match se joue à l'horaire officiel.",
  all_refused: "Demande(s) refusée(s) : l'horaire n'a pas changé, le match se joue à l'horaire officiel.",
  settled: "Plus rien en attente. L'horaire en vigueur est l'horaire officiel.",
};

interface ResponderProps {
  clubId?: string;
  readOnly: boolean;
  respond?: (derogationId: string, body: RespondToDerogationDto) => Promise<RespondToDerogationResultDto>;
  onChanged?: () => void;
}

function MatchDerogationsCard({ group, now, matchBasePath, ...responder }: ResponderProps & { group: DerogationMatchGroup; now: number; matchBasePath: string }) {
  const { match, derogations } = group;
  const isPast = match.matchDatetime ? Date.parse(match.matchDatetime) < now : false;
  const verdict = derogationVerdict(group).kind;
  const history = derogations.filter((d) => !d.actionRequired);
  // `teamName` (ex. "Seniors 2") plutôt que `categoryLabel` ("Seniors") : le club a plusieurs
  // équipes par catégorie (2026-09-26). Repli sur la catégorie si l'équipe n'est pas résolue.
  const team = match.teamName ?? match.categoryLabel ?? "Équipe ?";
  const opponent = match.opponentName ?? "?";
  const title = match.isHome === false ? `${opponent} – ${team}` : `${team} – ${opponent}`;
  const href = `${matchBasePath}/${match.matchId}`;
  return (
    <Card className="flex flex-col gap-3" data-glow={group.actionRequired || undefined}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="text-reflow min-w-0 flex-1 basis-60">
          <h3 className="type-card text-foreground">
            <Link href={href} className="underline-offset-4 hover:text-accent-text hover:underline">
              {title}
            </Link>{" "}
            <span className="text-[13px] font-normal text-muted">Rencontre {match.numero ?? "?"}</span>
          </h3>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-foreground">
            <span className="text-muted">Horaire officiel :</span>
            {match.matchDatetime ? formatOfficialSchedule(match.matchDatetime) : "date inconnue"}
            {match.matchDatetime ? (
              <StatusBadge tone={isPast ? "neutral" : "accent"} size="sm">
                {isPast ? "Match passé" : "À venir"}
              </StatusBadge>
            ) : null}
          </p>
          {match.venueLabel ? <p className="type-meta">{match.venueLabel}</p> : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {group.actionRequired ? (
            <StatusBadge tone="warning" icon={<BellRing />}>
              Action requise
            </StatusBadge>
          ) : null}
          <ButtonLink href={href} variant="secondary" size="sm" aria-label={`Ouvrir le match ${title}`}>
            Ouvrir le match
          </ButtonLink>
        </div>
      </div>

      {verdict === "action_required" ? derogations.filter((d) => d.actionRequired).map((d) => <DerogationToAnswer key={d.id} derogation={d} {...responder} />) : <p className="text-sm text-muted">{VERDICT_TEXT[verdict]}</p>}

      {history.length > 0 ? (
        <div className="flex flex-col gap-1.5">
          <p className="type-eyebrow">{derogations.length === 1 ? "La dérogation" : `Historique : ${derogations.length} dérogations`}</p>
          <ol className="divide-y divide-border overflow-hidden rounded-[var(--radius-md)] border border-border bg-surface" aria-label="Historique des dérogations de ce match">
            {history.map((derogation) => (
              <li key={derogation.id}>
                <DerogationEntry derogation={derogation} replacedOn={isRetainedSchedule(derogation) ? null : supersededBy(derogation, derogations)} />
              </li>
            ))}
          </ol>
        </div>
      ) : null}
    </Card>
  );
}

function changesText(derogation: DerogationListItemDto): string {
  const changes = describeRequestedChanges(derogation);
  if (changes.length > 0) return changes.join(" · ");
  if (!hasDerogationDetail(derogation)) return "Détail non récupéré sur FBI";
  return changesKnown(derogation) ? "Aucun changement coché sur FBI" : "Changement non précisé";
}

function deposit(derogation: DerogationListItemDto): string {
  const requester = resolveDemandeurTeam(derogation) ?? derogation.demandeur;
  return `${derogation.dateDepot ? `Déposée le ${derogation.dateDepot}` : "Date de dépôt inconnue"}${requester ? ` par ${requester}` : ""}${derogation.motif ? ` · « ${derogation.motif} »` : ""}`;
}

/** Une demande qui attend la réponse du club : tout ce qu'il faut pour décider, sans rien ouvrir. */
function DerogationToAnswer({ derogation, clubId, readOnly, respond, onChanged }: ResponderProps & { derogation: DerogationListItemDto }) {
  const requested = requestedSchedule(derogation);
  const { response } = derogation;
  // Un second envoi pour le même match est refusé par l'API tant que le premier n'est pas passé.
  const locked = response?.state === "waiting" || response?.state === "sent";
  return (
    <div className="flex flex-col gap-3">
      <div className="grid items-center gap-3 rounded-[var(--radius-md)] border border-border bg-surface px-4 py-3 sm:grid-cols-[1fr_auto_1fr]">
        <div>
          <p className="type-eyebrow">Aujourd&apos;hui</p>
          <p className="text-sm font-medium text-foreground">{derogation.matchDatetime ? formatOfficialSchedule(derogation.matchDatetime) : "Date inconnue"}</p>
          {derogation.venueLabel ? <p className="type-meta">{derogation.venueLabel}</p> : null}
        </div>
        <ArrowRight aria-hidden className="hidden size-4 text-subtle sm:block" />
        <div>
          <p className="type-eyebrow">Demandé</p>
          <p className="text-sm font-medium text-foreground">{requested.schedule ?? changesText(derogation)}</p>
          {requested.notes.length > 0 ? <p className="type-meta">{requested.notes.join(" · ")}</p> : null}
        </div>
      </div>
      <p className="text-sm text-muted">{deposit(derogation)}</p>
      <ScheduleConflict derogation={derogation} />
      {response ? <DerogationResponseNotice response={response} /> : null}
      {!readOnly && derogation.id && (respond || clubId) ? (
        <RespondToDerogationAction clubId={clubId} derogationId={derogation.id} submit={respond ? (body) => respond(derogation.id, body) : undefined} locked={locked} onChanged={onChanged} />
      ) : null}
      <details open className="group border-t border-border pt-3 [&_summary::-webkit-details-marker]:hidden">
        <summary className="flex min-h-8 cursor-pointer list-none items-center gap-1.5 text-[13px] text-muted">
          <ChevronDown aria-hidden className="size-3.5 transition-transform duration-150 group-open:rotate-180" />
          Tous les détails
        </summary>
        <div className="pt-3">
          <DerogationDetails derogation={derogation} />
        </div>
      </details>
    </div>
  );
}

function ScheduleConflict({ derogation }: { derogation: DerogationListItemDto }) {
  const conflict = derogation.scheduleConflict;
  if (!conflict) return null;
  return (
    <Notice tone="danger" title="Conflit de créneau (un match dure 2h)">
      {conflict.teamName ?? "Un match du club"} contre {conflict.opponentName ?? "?"} (rencontre {conflict.numero ?? "?"}) est déjà prévu {formatSlotRange(conflict.matchDatetime)}
      {conflict.venueLabel ? `, ${conflict.venueLabel}` : ""}.
    </Notice>
  );
}

function DerogationEntry({ derogation, replacedOn }: { derogation: DerogationListItemDto; /** Date de dépôt de la dérogation acceptée plus récente qui l'a remplacée. */ replacedOn: string | null }) {
  return (
    <>
      <details className="group [&_summary::-webkit-details-marker]:hidden">
        <summary className="flex min-h-12 cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2.5">
          <span className="flex flex-wrap items-center gap-1.5">
            <StatusBadge tone={etatTone(derogation.etat)} size="sm">
              {derogation.etat ?? "État inconnu"}
            </StatusBadge>
            {isRetainedSchedule(derogation) ? (
              <StatusBadge tone="accent" size="sm">
                Horaire retenu
              </StatusBadge>
            ) : replacedOn ? (
              <StatusBadge tone="neutral" size="sm">
                Remplacée le {replacedOn.split(" ")[0]}
              </StatusBadge>
            ) : null}
          </span>
          <span className="flex min-w-0 flex-1 basis-56 flex-col gap-0.5">
            <span className="text-sm font-medium text-foreground">{changesText(derogation)}</span>
            <span className="type-meta">{deposit(derogation)}</span>
          </span>
          <ChevronDown aria-hidden className="size-4 shrink-0 text-subtle transition-transform duration-150 group-open:rotate-180" />
        </summary>
        <div className="border-t border-border bg-surface-raised px-4 py-4">
          <DerogationDetails derogation={derogation} />
        </div>
      </details>
      {derogation.scheduleConflict ? (
        <div className="px-3 pb-3">
          <ScheduleConflict derogation={derogation} />
        </div>
      ) : null}
    </>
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

function FilterButton({ active, onClick, count, children }: { active: boolean; onClick: () => void; count: number; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-[var(--radius-sm)] border px-3 text-[13px] font-medium transition-[background-color,border-color,box-shadow,color] duration-150",
        active ? "border-foreground bg-foreground text-surface-raised" : "border-border bg-surface-raised text-muted shadow-1 hover:border-border-strong hover:text-foreground",
      )}
    >
      {children}
      <span className={cn("type-numeric rounded-full px-1.5 text-xs leading-5", active ? "bg-surface-raised/70" : "bg-surface-muted")}>{count}</span>
    </button>
  );
}
