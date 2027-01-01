import type { BadgeTone } from "@/components/ui/Badge";
import type { EmarqueTrackingMatchDto } from "@/lib/api/emarqueTracking";
import type { IntegrationStatusDto, SyncRunDto } from "@/lib/api/integrations";
import type { ServicesStatusDto, ServiceState } from "@/lib/api/servicesStatus";
import { groupTracking } from "./stats-groups";

/** « il y a 3 min », « il y a 6 h », « il y a 2 jours ». */
export function since(at: string, now: string): string {
  const minutes = Math.floor((new Date(now).getTime() - new Date(at).getTime()) / 60_000);
  if (minutes < 1) return "à l'instant";
  if (minutes < 60) return `il y a ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `il y a ${hours} h`;
  return `il y a ${Math.floor(hours / 24)} jours`;
}

const dayAndMonth = (date: string) => new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
const count = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

export type ConnectionKey = "ffbb" | "fbi" | "computer" | "sheets" | "reminders";

export interface Connection {
  key: ConnectionKey;
  title: string;
  /** `null` : état illisible pour l'instant. */
  badge: { label: string; tone: BadgeTone } | null;
  detail: string;
  /** Que faire, seulement si quelque chose est à vérifier. */
  action: string | null;
}

const OFF = { label: "Désactivé", tone: "neutral" } as const;
const ON = { label: "En marche", tone: "success" } as const;
const BADGES: Record<ServiceState, { label: string; tone: BadgeTone }> = {
  ok: ON,
  warning: { label: "À vérifier", tone: "warning" },
  paused: { label: "En pause", tone: "neutral" },
  off: OFF,
};
const UNKNOWN = "État indisponible";
const CONTACT = "Si cela dure, prévenez la personne qui gère l'application.";
/** Même délai que l'alerte de l'API : l'ordinateur du club passe toutes les 15 minutes. */
const SILENT_AFTER_MS = 45 * 60_000;

/** Identifiants enregistrés, mais l'ordinateur du club n'est pas encore passé : ni « En marche », ni « En erreur ». */
export const fbiUnchecked = (fbi: IntegrationStatusDto["fbi"]): boolean => fbi.configured && !fbi.connected && !fbi.lastLoginAt && !fbi.lastError;

/**
 * Les cinq choses dont vit le club (plan 38). Chaque lecture peut manquer (`null`) : sa ligne le dit, les autres restent.
 * `now` : heure du serveur.
 */
export function connections({ integrations, services, tracking, now }: { integrations: IntegrationStatusDto | null; services: ServicesStatusDto | null; tracking: readonly EmarqueTrackingMatchDto[] | null; now: string }): Connection[] {
  const last = (label: string, at: string | null | undefined, none: string) => (at ? `${label} ${since(at, now)}` : none);
  const warning = (state: ServiceState | undefined, text: string) => (state === "warning" ? text : null);
  const ffbb = integrations?.ffbb;
  const fbi = integrations?.fbi;
  const list: Connection[] = [
    {
      key: "ffbb",
      title: "FFBB",
      badge: ffbb && !ffbb.enabled ? OFF : services ? BADGES[services.ffbb.state] : null,
      detail: services || ffbb ? `Calendrier et classements, ${last("à jour", services ? services.ffbb.lastAt : ffbb?.lastSyncStatus === "success" ? ffbb.lastSyncAt : null, services ? "aucune mise à jour réussie" : "dernière mise à jour inconnue")}` : UNKNOWN,
      action: warning(services?.ffbb.state, `Les scores et les matchs déplacés peuvent être en retard. ${CONTACT}`),
    },
    {
      key: "fbi",
      title: "FBI",
      badge: !fbi ? null : !fbi.configured ? { label: "Pas connecté", tone: "neutral" } : fbi.connected ? ON : fbiUnchecked(fbi) ? { label: "Pas encore vérifié", tone: "neutral" } : { label: "En erreur", tone: "danger" },
      detail: !fbi ? UNKNOWN : !fbi.configured ? "Facultatif : feuilles de match, statistiques et dérogations" : fbi.activeJob ? "Une opération est en cours" : last("Dernier accès", fbi.lastLoginAt, "Aucun accès pour l'instant"),
      action: fbi?.configured && !fbi.connected && !fbiUnchecked(fbi) ? "Ouvrez FBI pour voir l'erreur et vérifier les identifiants." : null,
    },
  ];
  if (!services) {
    list.push({ key: "computer", title: "Ordinateur du club", badge: null, detail: UNKNOWN, action: null });
  } else if (services.clubComputer.state !== "off") {
    const { state, lastAt, pending } = services.clubComputer;
    const silent = state === "ok" && (!lastAt || new Date(now).getTime() - new Date(lastAt).getTime() > SILENT_AFTER_MS);
    list.push({
      key: "computer",
      title: "Ordinateur du club",
      badge: silent ? { label: "Sans nouvelles", tone: "neutral" } : BADGES[state],
      detail: `${last("Dernières nouvelles", lastAt, "Aucune nouvelle")}${pending > 0 ? `, ${count(pending, "demande FBI en attente", "demandes FBI en attente")}` : ""}`,
      action: warning(state, "Vérifiez qu'il est allumé, session ouverte."),
    });
  }
  const groups = tracking ? groupTracking(tracking) : null;
  const sheets = groups
    ? [
        groups.published.length ? count(groups.published.length, "publiée", "publiées") : null,
        groups.toCheck.length ? `${groups.toCheck.length} à vérifier` : null,
        groups.waiting.length ? `${groups.waiting.length} en attente` : null,
        groups.missing.length ? `${groups.missing.length} sans feuille` : null,
      ].filter(Boolean)
    : null;
  list.push(
    {
      key: "sheets",
      title: "Feuilles et statistiques",
      // L'API dit « ok » même quand la recherche automatique est coupée pour le club.
      badge: fbi?.configured && !fbi.autoImportEmarque ? OFF : services ? BADGES[services.emarque.state] : null,
      detail: fbi && !fbi.configured ? "Elles arrivent par FBI" : sheets ? sheets.join(", ") || "Aucun match joué cette saison" : services?.emarque.waiting ? count(services.emarque.waiting, "feuille à lire", "feuilles à lire") : UNKNOWN,
      action: warning(services?.emarque.state, `Des statistiques de match sont en retard. ${CONTACT}`),
    },
    {
      key: "reminders",
      title: "Rappels",
      badge: services ? BADGES[services.reminders.state] : null,
      detail: !services ? UNKNOWN : services.reminders.state === "paused" && services.reminders.resumeOn ? `Reprise le ${dayAndMonth(services.reminders.resumeOn)}` : last("Dernier passage", services.reminders.lastAt, "Aucun passage connu"),
      action: warning(services?.reminders.state, `Les rappels automatiques ne partent peut-être plus. ${CONTACT}`),
    },
  );
  return list;
}

const RUN_BADGES: Record<SyncRunDto["status"], { label: string; tone: BadgeTone }> = {
  running: { label: "En cours", tone: "info" },
  success: { label: "Réussie", tone: "success" },
  partial: { label: "Partielle", tone: "warning" },
  error: { label: "En erreur", tone: "danger" },
};

/** Résultat d'une mise à jour ; un statut inconnu reste affiché tel quel. */
export const runBadge = (status: string): { label: string; tone: BadgeTone } => (Object.hasOwn(RUN_BADGES, status) ? RUN_BADGES[status as SyncRunDto["status"]] : { label: status, tone: "neutral" });

function duration(startedAt: string, finishedAt: string): string {
  const seconds = Math.max(0, Math.round((new Date(finishedAt).getTime() - new Date(startedAt).getTime()) / 1000));
  return seconds < 60 ? count(seconds, "seconde", "secondes") : `${Math.floor(seconds / 60)} min${seconds % 60 ? ` ${seconds % 60} s` : ""}`;
}

/** « Aujourd'hui à 09:04 », « Hier à 22:00 », « Mardi 29 décembre à 18:30 » */
export function moment(iso: string, now: string, timeZone: string): string {
  const day = (date: Date) => date.toLocaleDateString("en-CA", { timeZone });
  const at = new Date(iso);
  const time = at.toLocaleTimeString("fr-FR", { timeZone, hour: "2-digit", minute: "2-digit" });
  const today = new Date(now);
  const yesterday = new Date(new Date(`${day(today)}T12:00:00Z`).getTime() - 86_400_000).toISOString().slice(0, 10);
  const label = day(at) === day(today) ? "Aujourd'hui" : day(at) === yesterday ? "Hier" : at.toLocaleDateString("fr-FR", { timeZone, weekday: "long", day: "numeric", month: "long" });
  return `${label.charAt(0).toUpperCase()}${label.slice(1)} à ${time}`;
}

/** « Aujourd'hui à 09:04, 38 secondes » */
export const runText = (run: SyncRunDto, now: string, timeZone: string): string => `${moment(run.startedAt, now, timeZone)}${run.finishedAt ? `, ${duration(run.startedAt, run.finishedAt)}` : ""}`;
