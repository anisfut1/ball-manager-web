"use client";

import { useEffect, useState } from "react";
import { Check, ListChecks } from "lucide-react";
import { StatusBadge } from "@/components/ui/Badge";
import { Card, CardHeader } from "@/components/ui/Card";
import { Notice } from "@/components/ui/Notice";
import { cn } from "@/components/ui/cn";
import { ApiError } from "@/lib/api/client";
import { getMyCoachChecklist, setCoachTaskDone, type MyCoachChecklistDto } from "@/lib/api/coachTasks";
import { weekRangeLabel } from "./week";

/**
 * « Ma checklist de la semaine » (accueil de l'espace licencié) : tâches que
 * les admins du club ont affectées au coach. Rien n'est affiché pour un
 * licencié qui n'est pas coach et n'a aucune tâche. Une panne n'empêche pas l'accueil.
 */
export function CoachChecklist({ clubSlug, token, isCoach }: { clubSlug: string; token: string; /** Coach : une panne est signalée (sinon le bloc reste absent, rien n'est attendu). */ isCoach: boolean }) {
  const [data, setData] = useState<MyCoachChecklistDto | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    getMyCoachChecklist(clubSlug, token)
      .then((result) => !cancelled && setData(result))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [clubSlug, token, attempt]);

  if (!data && failed && isCoach) {
    return (
      <Notice tone="warning" title="Ta checklist de la semaine n'a pas pu être chargée">
        <button
          type="button"
          className="font-medium underline underline-offset-4"
          onClick={() => {
            setFailed(false);
            setAttempt((n) => n + 1);
          }}
        >
          Réessayer
        </button>
      </Notice>
    );
  }
  if (!data || (!data.isCoach && data.items.length === 0)) return null;

  async function toggle(taskId: string, done: boolean) {
    if (!data) return;
    setPending(taskId);
    setError(null);
    // Affichage immédiat, corrigé par la réponse du serveur.
    setData({ ...data, items: data.items.map((i) => (i.taskId === taskId ? { ...i, done } : i)) });
    try {
      setData(await setCoachTaskDone(clubSlug, token, taskId, done, data.week));
    } catch (err) {
      setData(data);
      setError(err instanceof ApiError ? err.message : "Enregistrement impossible pour le moment.");
    } finally {
      setPending(null);
    }
  }

  const left = data.items.filter((i) => !i.done).length;

  return (
    <Card className="flex flex-col gap-4">
      <CardHeader
        icon={<ListChecks />}
        title="Ma checklist de la semaine"
        description={`Semaine ${weekRangeLabel(data.week)}`}
        actions={
          data.items.length ? (
            <StatusBadge tone={left === 0 ? "success" : "warning"}>{left === 0 ? "Tout est fait" : `${left} à faire`}</StatusBadge>
          ) : null
        }
      />
      {error ? (
        <Notice tone="danger" live>
          {error}
        </Notice>
      ) : null}
      {data.items.length === 0 ? (
        <p className="type-meta">Rien à faire cette semaine. Le club t&apos;ajoutera ici les actions à mener.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-border">
          {data.items.map((item) => (
            <li key={item.taskId}>
              <label className={cn("flex cursor-pointer items-start gap-3 py-3", pending === item.taskId && "opacity-60")}>
                <input type="checkbox" className="peer sr-only" checked={item.done} disabled={pending === item.taskId} onChange={(e) => toggle(item.taskId, e.target.checked)} />
                <span
                  aria-hidden
                  className={cn(
                    "mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md border-2 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-accent/40",
                    item.done ? "border-success bg-success text-white" : "border-border-strong bg-surface-raised",
                  )}
                >
                  {item.done ? <Check className="size-4" strokeWidth={3} /> : null}
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className={cn("font-medium text-foreground", item.done && "text-muted line-through")}>{item.title}</span>
                  {item.notes ? <span className="type-meta whitespace-pre-line">{item.notes}</span> : null}
                  {item.overdue && !item.done ? (
                    <span className="mt-1">
                      <StatusBadge size="sm" tone="danger">
                        En retard
                      </StatusBadge>
                    </span>
                  ) : null}
                </span>
              </label>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
