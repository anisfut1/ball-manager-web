import { unstable_rethrow } from "next/navigation";
import { AlertTriangle, CheckCircle2, CircleOff, PauseCircle } from "lucide-react";
import type { ReactNode } from "react";
import { StatusBadge, type BadgeTone } from "@/components/ui/Badge";
import { Notice } from "@/components/ui/Notice";
import type { ServicesStatusDto, ServiceState } from "@/lib/api/servicesStatus";
import { logError } from "@/lib/logger";
import { getServicesStatus } from "./suivi";

const BADGES: Record<Exclude<ServiceState, "off">, { label: string; tone: BadgeTone; icon: ReactNode }> = {
  ok: { label: "En marche", tone: "success", icon: <CheckCircle2 /> },
  warning: { label: "À vérifier", tone: "warning", icon: <AlertTriangle /> },
  paused: { label: "En pause", tone: "neutral", icon: <PauseCircle /> },
};

/** « il y a 3 min », « il y a 6 h », « il y a 2 jours », à l'heure de la réponse de l'API. */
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

export interface ServiceRow {
  key: string;
  title: string;
  state: ServiceState;
  detail: string;
  /** Pas de nouvelles récentes, mais rien à faire : ni « En marche », ni une alerte. */
  silent?: boolean;
  /** Que faire, seulement en cas d'alerte. */
  action: string;
}

/** Même délai que l'alerte de l'API : l'ordinateur du club passe toutes les 15 minutes. */
const SILENT_AFTER_MS = 45 * 60_000;

const CONTACT = "Si cela dure, prévenez la personne qui gère l'application.";

export function serviceRows({ checkedAt, reminders, ffbb, clubComputer, emarque }: ServicesStatusDto): ServiceRow[] {
  const last = (label: string, at: string | null, none: string) => (at ? `${label} ${since(at, checkedAt)}` : none);
  const pending = clubComputer.pending > 0 ? `, ${count(clubComputer.pending, "demande FBI en attente", "demandes FBI en attente")}` : "";
  const rows: ServiceRow[] = [
    {
      key: "reminders",
      title: "Rappels",
      state: reminders.state,
      detail: reminders.state === "paused" && reminders.resumeOn ? `Reprise le ${dayAndMonth(reminders.resumeOn)}` : last("Dernier passage", reminders.lastAt, "Aucun passage connu"),
      action: `Les rappels automatiques ne partent peut-être plus. ${CONTACT}`,
    },
    {
      key: "ffbb",
      title: "Calendrier FFBB",
      state: ffbb.state,
      detail: last("Dernière synchronisation réussie", ffbb.lastAt, "Aucune synchronisation réussie"),
      action: `Les scores et les matchs déplacés peuvent être en retard. ${CONTACT}`,
    },
    {
      key: "clubComputer",
      title: "Ordinateur du club",
      state: clubComputer.state,
      silent: clubComputer.state === "ok" && (!clubComputer.lastAt || new Date(checkedAt).getTime() - new Date(clubComputer.lastAt).getTime() > SILENT_AFTER_MS),
      detail: `${last("Dernières nouvelles", clubComputer.lastAt, "Aucune nouvelle")}${pending}`,
      action: "Vérifiez que l'ordinateur du club est allumé, session ouverte.",
    },
    {
      key: "emarque",
      title: "Stats e-Marque",
      state: emarque.state,
      detail: emarque.waiting > 0 ? count(emarque.waiting, "feuille à lire", "feuilles à lire") : "Aucune feuille en attente",
      action: `Des stats de match sont en retard. ${CONTACT}`,
    },
  ];
  return rows.filter((row) => row.state !== "off");
}

export function ServiceBadge({ row }: { row: ServiceRow }) {
  if (row.state === "off") return null;
  const badge = row.silent ? { label: "Sans nouvelles", tone: "neutral" as const, icon: <CircleOff /> } : BADGES[row.state];
  return (
    <StatusBadge tone={badge.tone} icon={badge.icon} size="sm">
      {badge.label}
    </StatusBadge>
  );
}

/** Services automatiques du club ; une lecture impossible ne bloque pas le reste de la page. */
export async function ServicesStatus({ clubId }: { clubId: string }) {
  let status: ServicesStatusDto;
  try {
    status = await getServicesStatus(clubId);
  } catch (error) {
    unstable_rethrow(error); // redirection /login sur 401 : ne jamais l'avaler
    logError("Lecture de l'état des services échouée", error, { clubId });
    return (
      <Notice tone="warning" title="État des services indisponible">
        Rechargez la page dans quelques instants.
      </Notice>
    );
  }
  return (
    <ul className="surface-card divide-y divide-border overflow-hidden">
      {serviceRows(status).map((row) => (
        <li key={row.key} className="flex items-start justify-between gap-4 px-4 py-3.5">
          <div className="flex min-w-0 flex-col gap-1">
            <p className="text-sm font-medium text-foreground">{row.title}</p>
            <p className="type-meta">{row.detail}</p>
            {row.state === "warning" ? <p className="text-sm text-foreground">{row.action}</p> : null}
          </div>
          <ServiceBadge row={row} />
        </li>
      ))}
    </ul>
  );
}
