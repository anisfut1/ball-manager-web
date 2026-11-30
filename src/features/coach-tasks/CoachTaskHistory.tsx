"use client";

import { useEffect, useState } from "react";
import { CircleCheck, CircleX, History } from "lucide-react";
import { Field, Select } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { Sheet } from "@/components/ui/Sheet";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/States";
import { browserApi } from "@/lib/api/browserClient";
import { ApiError } from "@/lib/api/client";
import type { CoachTaskEventDto } from "@/lib/api/coachTasks";
import { formatEventDay, formatEventTime } from "./history-format";
import { weekRangeLabel } from "./week";

const ALL = "";

/**
 * Historique des coches / décoches (demande du club, 2026-11-30 : « le jour,
 * la date, l'heure ; s'il coche, décoche, recoche, je veux le voir »).
 * Une ligne par changement d'état, le plus récent en haut.
 */
export function CoachTaskHistory({
  open,
  onClose,
  clubId,
  timeZone,
  task,
  coaches,
}: {
  open: boolean;
  onClose: () => void;
  clubId: string;
  timeZone: string;
  /** Tâche précise, sinon tout le club. */
  task: { id: string; title: string } | null;
  coaches: { id: string; firstName: string; lastName: string }[];
}) {
  const [coach, setCoach] = useState(ALL);
  // Résultat rattaché à sa requête : une autre tâche / un autre coach affiche le chargement, jamais l'ancien résultat.
  const [result, setResult] = useState<{ key: string; events: CoachTaskEventDto[] | null; error: string | null } | null>(null);
  const key = `${task?.id ?? "club"}:${coach}`;

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    browserApi.coachTasks
      .history(clubId, { taskId: task?.id, licencieId: coach || undefined })
      .then((list) => !cancelled && setResult({ key, events: list, error: null }))
      .catch((err: unknown) => !cancelled && setResult({ key, events: null, error: err instanceof ApiError ? err.message : "Historique indisponible pour le moment." }));
    return () => {
      cancelled = true;
    };
  }, [open, clubId, task?.id, coach, key]);

  const current = open && result?.key === key ? result : null;
  const events = current?.events ?? null;
  const error = current?.error ?? null;

  // Regroupé par jour (dans le fuseau du club).
  const days: { day: string; items: CoachTaskEventDto[] }[] = [];
  for (const e of events ?? []) {
    const day = formatEventDay(e.at, timeZone);
    const last = days[days.length - 1];
    if (last && last.day === day) last.items.push(e);
    else days.push({ day, items: [e] });
  }

  return (
    <Sheet open={open} onClose={onClose} title={task ? `Historique : ${task.title}` : "Historique des coches"} description="Chaque coche et décoche des coachs, avec le jour et l'heure.">
      <div className="flex flex-col gap-4">
        <Field label="Coach">
          {(p) => (
            <Select {...p} value={coach} onChange={(e) => setCoach(e.target.value)}>
              <option value={ALL}>Tous les coachs</option>
              {coaches.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.firstName} {c.lastName}
                </option>
              ))}
            </Select>
          )}
        </Field>
        {error ? (
          <Notice tone="danger" live>
            {error}
          </Notice>
        ) : null}
        {!events && !error ? <ListSkeleton rows={4} /> : null}
        {events && events.length === 0 ? <EmptyState compact icon={<History />} title="Rien pour l'instant" description="Les coches et décoches des coachs s'afficheront ici." /> : null}
        {days.map(({ day, items }) => (
          <section key={day} className="flex flex-col gap-1">
            <h3 className="type-eyebrow first-letter:uppercase">{day}</h3>
            <ul className="flex flex-col divide-y divide-border">
              {items.map((e) => (
                <li key={e.id} className="flex items-start gap-3 py-2.5">
                  {e.action === "checked" ? <CircleCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-success" /> : <CircleX aria-hidden className="mt-0.5 size-5 shrink-0 text-warning" />}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-foreground">
                      <span className="font-semibold">
                        {e.firstName} {e.lastName}
                      </span>{" "}
                      {e.action === "checked" ? "a coché" : "a décoché"}
                      {task ? null : <> « {e.taskTitle} »</>}
                    </p>
                    <p className="type-meta">Semaine {weekRangeLabel(e.week)}</p>
                  </div>
                  <time dateTime={e.at} className="type-meta shrink-0 tabular-nums">
                    {formatEventTime(e.at, timeZone)}
                  </time>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {events && events.length >= 300 ? <p className="type-meta">Seuls les 300 derniers événements sont affichés.</p> : null}
      </div>
    </Sheet>
  );
}
