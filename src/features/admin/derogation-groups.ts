import type { DerogationListItemDto } from "@/lib/api/derogations";
import { against } from "@/lib/ui/against";

/**
 * Regroupement des dérogations FBI PAR MATCH — retour du club, 2026-10-07 :
 * "je veux avoir l'historique des dérogs en 1 carte pour 1 match, et pas 1
 * carte par-ci par-là, ça peut induire en erreur" (ex. rencontre 9608 : 3
 * dérogations dont 2 refusées, chacune dans sa propre carte).
 */
export interface DerogationMatchGroup {
  key: string;
  /** Dérogations de ce match, dans l'ordre chronologique de dépôt (dates inconnues en dernier). */
  derogations: DerogationListItemDto[];
  /** Première ligne du groupe — porte les infos du match (numéro, équipe, adversaire, date FFBB). */
  match: DerogationListItemDto;
  actionRequired: boolean;
}

/** "jj/mm/aaaa[ HH:MM]" (format FBI) → horodatage, ou `null` si absent/illisible — jamais deviné. */
export function parseFbiDate(value: string | null | undefined): number | null {
  const match = value?.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/);
  if (!match) return null;
  const time = Date.UTC(Number(match[3]), Number(match[2]) - 1, Number(match[1]), Number(match[4] ?? 0), Number(match[5] ?? 0));
  return Number.isNaN(time) ? null : time;
}

/** Ordre chronologique d'une dérogation : sa date de dépôt sur FBI. */
function derogationTime(derogation: DerogationListItemDto): number | null {
  return parseFbiDate(derogation.dateDepot);
}

/** Dérogation acceptée dont l'horaire demandé est l'horaire officiel actuel du match. */
export function isRetainedSchedule(d: DerogationListItemDto): boolean {
  return etatTone(d.etat) === "success" && requestMatchesOfficial(d, parisSlot(d.matchDatetime));
}

/**
 * Ordre CHRONOLOGIQUE (retour du club, 2026-10-08 : "le 11 on l'a calée à
 * 16h30 et le 21 on l'a remise à 17h30") : la plus ancienne déposée en
 * premier ; sans date de dépôt connue, en dernier, sans ordre inventé.
 */
function compareDerogations(a: DerogationListItemDto, b: DerogationListItemDto): number {
  const ta = derogationTime(a);
  const tb = derogationTime(b);
  if (ta !== null && tb !== null) return ta - tb;
  if (ta !== null) return -1;
  if (tb !== null) return 1;
  return 0;
}

/** Ce que touche une dérogation (date, horaire, salle) : cases FBI si lues, sinon valeurs demandées présentes. */
function changedKinds(d: DerogationListItemDto): Set<"date" | "horaire" | "salle"> {
  const kinds = new Set<"date" | "horaire" | "salle">();
  const known = changesKnown(d);
  if (known ? d.modifierDate : d.dateRencontreDemandee) kinds.add("date");
  if (known ? d.modifierHoraire : d.heureDemandee) kinds.add("horaire");
  if (d.modifierSalle) kinds.add("salle");
  return kinds;
}

/**
 * Dérogation acceptée remplacée par une dérogation acceptée déposée PLUS
 * TARD qui change la même chose (date, horaire ou salle) — ex. n°25 :
 * salle → Lido le 14/09, puis salle → Maurice Clavel le 18/09. Dates de
 * dépôt connues des deux côtés, sinon rien n'est affirmé. Renvoie la date
 * de dépôt de la remplaçante.
 */
export function supersededBy(d: DerogationListItemDto, all: DerogationListItemDto[]): string | null {
  if (etatTone(d.etat) !== "success") return null;
  const kinds = changedKinds(d);
  const t = derogationTime(d);
  if (kinds.size === 0 || t === null) return null;
  const next = all
    .filter((o) => o !== d && etatTone(o.etat) === "success" && [...changedKinds(o)].some((k) => kinds.has(k)))
    .map((o) => ({ o, t: derogationTime(o) }))
    .filter((x): x is { o: DerogationListItemDto; t: number } => x.t !== null && x.t > t)
    .sort((a, b) => a.t - b.t)[0];
  return next ? next.o.dateDepot : null;
}

function groupKey(derogation: DerogationListItemDto): string {
  if (derogation.matchId) return `match:${derogation.matchId}`;
  if (derogation.numero) return `numero:${derogation.numero}`;
  return `derogation:${derogation.id}`;
}

/**
 * Un groupe par match (`matchId`, sinon numéro de rencontre, sinon la
 * dérogation seule). Ordre des groupes : action requise d'abord, puis match
 * le plus proche dans le temps en premier (date FFBB), comme la liste
 * d'origine sinon.
 */
export function groupDerogationsByMatch(derogations: DerogationListItemDto[]): DerogationMatchGroup[] {
  const byKey = new Map<string, DerogationListItemDto[]>();
  for (const derogation of derogations) {
    const key = groupKey(derogation);
    byKey.set(key, [...(byKey.get(key) ?? []), derogation]);
  }

  const groups: DerogationMatchGroup[] = Array.from(byKey.entries()).map(([key, items]) => {
    const sorted = [...items].sort(compareDerogations);
    return { key, derogations: sorted, match: sorted[0]!, actionRequired: sorted.some((d) => d.actionRequired) };
  });

  return groups.sort((a, b) => {
    if (a.actionRequired !== b.actionRequired) return a.actionRequired ? -1 : 1;
    const ta = a.match.matchDatetime ? Date.parse(a.match.matchDatetime) : NaN;
    const tb = b.match.matchDatetime ? Date.parse(b.match.matchDatetime) : NaN;
    if (!Number.isNaN(ta) && !Number.isNaN(tb)) return ta - tb;
    if (!Number.isNaN(ta)) return -1;
    if (!Number.isNaN(tb)) return 1;
    return 0;
  });
}

/** Date "jj/mm/aaaa" et heure "HH:MM" d'un horodatage, en heure française. */
export function parisSlot(iso: string | null | undefined): { date: string; time: string } | null {
  if (!iso) return null;
  const value = new Date(iso);
  if (Number.isNaN(value.getTime())) return null;
  return {
    date: value.toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", day: "2-digit", month: "2-digit", year: "numeric" }),
    time: value.toLocaleTimeString("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" }),
  };
}

/** Le détail FBI (page de la dérogation) a-t-il été récupéré ? Sinon seules les colonnes du tableau sont connues. */
export function hasDerogationDetail(d: DerogationListItemDto): boolean {
  return Boolean(d.demandeur || d.motif || d.dateRencontreDemandee || d.heureDemandee || d.adversaire || d.dateReponse || d.acceptation || d.motifRefus);
}

/**
 * La date/heure DEMANDÉE correspond-elle à l'horaire officiel actuel du
 * match ? Comparaison stricte des seuls champs renseignés sur FBI (une date
 * demandée absente n'est jamais supposée) ; `false` si rien n'est demandé.
 */
export function requestMatchesOfficial(d: DerogationListItemDto, official: { date: string; time: string } | null): boolean {
  if (!official) return false;
  const date = d.dateRencontreDemandee?.trim() || null;
  const time = d.heureDemandee?.trim() || null;
  if (!date && !time) return false;
  return (!date || date === official.date) && (!time || time === official.time);
}

export type DerogationVerdict =
  | { kind: "action_required" }
  | { kind: "pending" }
  | { kind: "accepted_current" }
  | { kind: "all_refused" }
  | { kind: "settled" };

/**
 * Conclusion d'un match en une phrase (retour du club, 2026-10-07 : "le
 * match a été joué à 17h30 mais dans les dérogs rien me le fait
 * comprendre"). Uniquement à partir des états FBI et de l'horaire officiel,
 * jamais d'ordre chronologique supposé entre dérogations non datées.
 */
export function derogationVerdict(group: DerogationMatchGroup): DerogationVerdict {
  if (group.actionRequired) return { kind: "action_required" };
  const tones = group.derogations.map((d) => etatTone(d.etat));
  if (tones.includes("warning")) return { kind: "pending" };
  const official = parisSlot(group.match.matchDatetime);
  if (group.derogations.some((d) => etatTone(d.etat) === "success" && requestMatchesOfficial(d, official))) return { kind: "accepted_current" };
  if (tones.length > 0 && tones.every((t) => t === "danger")) return { kind: "all_refused" };
  return { kind: "settled" };
}

/** Ce qu'une dérogation demande de changer : lu dans la liste comme sur la fiche d'un match. */
export type DerogationChange = Pick<DerogationListItemDto, "matchDatetime" | "dateRencontreDemandee" | "heureDemandee" | "modifierDate" | "modifierHoraire" | "modifierSalle" | "salleDemandee" | "inverserRencontre" | "inverserEquipe">;

/**
 * Ce que la dérogation demande de changer, avec la NOUVELLE valeur (retour
 * du club, 2026-10-08 : "si y'a une dérog c'est que ça a changé"). Cases
 * du formulaire FBI ("Modifier la date / l'horaire / la salle", "Inverser
 * la rencontre / seulement les équipes") ; tant qu'elles n'ont pas été
 * lues, repli sur les valeurs demandées présentes. Jamais d'"avant" :
 * FBI ne le donne pas sur la dérogation.
 */
export function describeRequestedChanges(d: DerogationChange): string[] {
  const known = changesKnown(d);
  const changes: string[] = [];
  if (known ? d.modifierDate : d.dateRencontreDemandee) changes.push(`Date : ${d.dateRencontreDemandee ?? "non précisée"}`);
  if (known ? d.modifierHoraire : d.heureDemandee) changes.push(`Horaire : ${d.heureDemandee ?? "non précisé"}`);
  if (d.modifierSalle) changes.push(`Salle : ${d.salleDemandee ?? "non précisée"}`);
  if (d.inverserRencontre) changes.push("Inversion de la rencontre");
  if (d.inverserEquipe) changes.push("Inversion des équipes seulement");
  return changes;
}

/** Les cases du formulaire ont-elles été lues pour cette dérogation ? */
export function changesKnown(d: DerogationChange): boolean {
  return [d.modifierDate, d.modifierHoraire, d.modifierSalle, d.inverserRencontre, d.inverserEquipe].some((v) => v !== null && v !== undefined);
}

/** Couleur d'un état FBI — uniquement sur les mots présents dans le libellé, neutre sinon. */
export function etatTone(etat: string | null | undefined): "success" | "danger" | "warning" | "neutral" {
  const value = (etat ?? "").toLowerCase();
  if (value.includes("refus")) return "danger";
  if (value.includes("accept")) return "success";
  if (value.includes("en cours")) return "warning";
  return "neutral";
}

/** Le club doit encore répondre : rien n'est déjà en route vers FBI. Même règle pour la liste, l'accueil et les compteurs. */
export const awaitsAnswer = (d: Pick<DerogationListItemDto, "actionRequired" | "response">): boolean => d.actionRequired && d.response?.state !== "waiting" && d.response?.state !== "sent";

/** La dérogation qui explique la situation du match : celle en cours, celle retenue, sinon la dernière. */
export function leadingDerogation(group: DerogationMatchGroup): DerogationListItemDto {
  const { kind } = derogationVerdict(group);
  const official = parisSlot(group.match.matchDatetime);
  const found =
    kind === "pending"
      ? group.derogations.findLast((d) => etatTone(d.etat) === "warning")
      : kind === "accepted_current"
        ? group.derogations.findLast((d) => etatTone(d.etat) === "success" && requestMatchesOfficial(d, official))
        : undefined;
  return found ?? group.derogations.at(-1)!;
}

export type DerogationStage = "answer" | "waiting" | "done";

/** Ce que le match demande au club : répondre, attendre, ou rien. */
export function derogationStage(group: DerogationMatchGroup): DerogationStage {
  if (group.derogations.some(awaitsAnswer)) return "answer";
  const { kind } = derogationVerdict(group);
  // Réponse en route vers FBI.
  return kind === "action_required" || kind === "pending" ? "waiting" : "done";
}

/**
 * Date et heure du match si la demande est acceptée, et les autres changements.
 * Une valeur que FBI ne donne pas est reprise de l'horaire officiel seulement
 * si la case correspondante n'est pas cochée ; sinon rien n'est supposé.
 */
export function requestedSchedule(d: DerogationChange): { schedule: string | null; notes: string[] } {
  const known = changesKnown(d);
  const official = parisSlot(d.matchDatetime);
  const date = d.dateRencontreDemandee?.trim() || (known && !d.modifierDate ? official?.date : null) || null;
  const time = d.heureDemandee?.trim() || (known && !d.modifierHoraire ? official?.time : null) || null;
  const at = date ? parseFbiDate(date) : null;
  const asksSchedule = Boolean(d.dateRencontreDemandee || d.heureDemandee);

  const notes: string[] = [];
  if (d.modifierSalle) notes.push(`Salle : ${d.salleDemandee ?? "non précisée"}`);
  else if (known) notes.push("Même salle");
  if (d.inverserRencontre) notes.push("Inversion de la rencontre");
  if (d.inverserEquipe) notes.push("Inversion des équipes seulement");
  if (!asksSchedule || at === null || time === null) return { schedule: null, notes: notes.filter((note) => note === "Même salle") };

  return { schedule: `${dayLabel(new Date(at), "UTC")}, ${time}`, notes };
}

/** Tout ce qu'accepter entraîne, en une phrase, avant un envoi impossible à annuler : horaire, salle, inversions. */
export function acceptedSentence(title: string, d: DerogationChange): string {
  const { schedule, notes } = requestedSchedule(d);
  if (schedule) return [`${title} se jouera ${schedule.toLowerCase()}`, ...notes].join(". ") + ".";
  const changes = describeRequestedChanges(d);
  return `${title}. ${changes.length ? changes.join(", ") : "Le changement demandé n'a pas été lu sur FBI"}.`;
}

/** Saison (de juillet à juin) d'une date : l'année ne s'écrit que hors de la saison en cours (REGLES_UI.md §8). */
const seasonOf = (date: Date) => date.getUTCFullYear() - (date.getUTCMonth() < 6 ? 1 : 0);

/** « Dimanche 17 janvier » pour un jour « 2027-01-17 » ou « 17/01/2027 » ; `null` s'il ne se lit pas. */
export function longDay(value: string | null | undefined): string | null {
  const at = parseFbiDate(value?.includes("-") ? value.split("-").reverse().join("/") : value);
  return at === null ? null : dayLabel(new Date(at), "UTC");
}

function dayLabel(date: Date, timeZone: string): string {
  const day = date.toLocaleDateString("fr-FR", { timeZone, weekday: "long", day: "numeric", month: "long", ...(seasonOf(date) === seasonOf(new Date()) ? {} : { year: "numeric" }) });
  return `${day.charAt(0).toUpperCase()}${day.slice(1)}`;
}

/** « Samedi 16 janvier, 15:00 », heure française : le fuseau du serveur ou du navigateur ne compte jamais. */
export function officialSchedule(iso: string | null | undefined): string | null {
  const slot = parisSlot(iso);
  return iso && slot ? `${dayLabel(new Date(iso), "Europe/Paris")}, ${slot.time}` : null;
}

/** « U15 M contre Union du Lac ». L'équipe (« Seniors 2 ») plutôt que la catégorie : le club en a plusieurs par âge. */
export function derogationTitle(match: Pick<DerogationListItemDto, "teamName" | "categoryLabel" | "opponentName" | "isHome">): string {
  return `${match.teamName ?? match.categoryLabel ?? "Équipe inconnue"} ${against(match.isHome, match.opponentName)}`;
}

/** « Vérifiées aujourd'hui à 10:00 », ou rien de lu encore. */
export function lastCheckLabel(derogations: readonly DerogationListItemDto[]): string {
  const latest = derogations.reduce<string | null>((max, d) => (max === null || d.checkedAt > max ? d.checkedAt : max), null);
  if (!latest) return "Réponses et demandes connues de la FFBB";
const key = (date: Date) => date.toLocaleDateString("fr-CA", { timeZone: "Europe/Paris" });
  const ago = (days: number) => key(new Date(Date.now() - days * 86_400_000));
  const read = key(new Date(latest));
  const day = read === ago(0) ? "aujourd'hui" : read === ago(1) ? "hier" : `le ${new Date(latest).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "long" })}`;
  return `Vérifiées ${day} à ${parisSlot(latest)!.time}`;
}
