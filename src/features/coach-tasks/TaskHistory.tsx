"use client";

import { useEffect, useState } from "react";
import { CircleCheck, CircleX, History } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { ApiError } from "@/lib/api/client";
import type { CoachTaskEventDto } from "@/lib/api/coachTasks";
import { formatEventDay, formatEventTime } from "./history-format";
import { weekRangeLabel } from "./week";

/**
 * Historique des coches et décoches (demande du club, 2026-11-30 : « le jour, la date, l'heure ; s'il coche, décoche,
 * recoche, je veux le voir »). Une ligne par changement, le plus récent en haut. `taskId` absent : tout le club.
 */
export function TaskHistory({ load, timeZone, taskId, coachId }: { load: (filters: { taskId?: string; licencieId?: string }) => Promise<CoachTaskEventDto[]>; timeZone: string; taskId?: string; coachId: string | null }) {
  // Résultat rattaché à sa demande : un autre coach affiche le chargement, jamais l'ancien résultat.
  const [result, setResult] = useState<{ key: string; events: CoachTaskEventDto[] | null; error: string | null } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const key = `${taskId ?? "club"}:${coachId ?? ""}:${attempt}`;

  useEffect(() => {
    let cancelled = false;
    load({ taskId, licencieId: coachId ?? undefined })
      .then((events) => !cancelled && setResult({ key, events, error: null }))
      .catch((err: unknown) => !cancelled && setResult({ key, events: null, error: err instanceof ApiError ? err.message : "À réessayer dans un instant." }));
    return () => {
      cancelled = true;
    };
  }, [load, taskId, coachId, key]);

  const current = result?.key === key ? result : null;
  if (!current) return <ListSkeleton rows={4} part />;
  if (!current.events) return <ErrorState title="Historique indisponible" description={current.error} action={<Button onClick={() => setAttempt((n) => n + 1)}>Réessayer</Button>} />;
  if (current.events.length === 0) return <EmptyState compact icon={<History />} title="Rien pour l'instant" description="Ce que les coachs cochent et décochent s'affiche ici, avec le jour et l'heure." />;

  const days = new Map<string, CoachTaskEventDto[]>();
  for (const event of current.events) {
    const day = formatEventDay(event.at, timeZone);
    days.set(day, [...(days.get(day) ?? []), event]);
  }
  return (
    <div className="flex flex-col gap-5">
      {[...days].map(([day, events]) => (
        <section key={day} aria-label={day}>
          <h2 className="mb-2 px-1 text-[15px] font-semibold text-muted first-letter:uppercase">{day}</h2>
          <ul className="surface-card divide-y divide-border px-5 sm:px-6">
            {events.map((e) => (
              <li key={e.id} className="flex items-start gap-3 py-3">
                {e.action === "checked" ? <CircleCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-success" /> : <CircleX aria-hidden className="mt-0.5 size-5 shrink-0 text-warning" />}
                <div className="text-reflow min-w-0 flex-1">
                  <p className="text-[15px] text-foreground">
                    <span className="font-semibold">
                      {e.firstName} {e.lastName}
                    </span>{" "}
                    {e.action === "checked" ? "a coché" : "a décoché"}
                    {taskId ? null : <> «&nbsp;{e.taskTitle}&nbsp;»</>}
                  </p>
                  <p className="text-sm text-muted">Semaine {weekRangeLabel(e.week)}</p>
                </div>
                <time dateTime={e.at} className="type-numeric shrink-0 text-sm text-muted">
                  {formatEventTime(e.at, timeZone)}
                </time>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {current.events.length >= 300 ? <p className="type-meta px-1">Seuls les 300 derniers changements sont affichés.</p> : null}
    </div>
  );
}
