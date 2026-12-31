"use client";

import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { StatusBadge } from "@/components/ui/Badge";
import { Notice } from "@/components/ui/Notice";
import { SectionHeader } from "@/components/ui/PageHeader";
import { cn } from "@/components/ui/cn";
import { ApiError } from "@/lib/api/client";
import { getMyCoachChecklist, setCoachTaskDone, type MyCoachChecklistDto } from "@/lib/api/coachTasks";
import { weekRangeLabel } from "./week";

/**
 * « Ma checklist » (accueil de l'espace licencié) : tâches que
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
    <section aria-labelledby="checklist-title" className="flex flex-col gap-3">
      <SectionHeader
        id="checklist-title"
        title="Ma checklist"
        description={`Semaine ${weekRangeLabel(data.week)}`}
        action={data.items.length ? <StatusBadge size="sm" tone={left === 0 ? "success" : "warning"}>{left === 0 ? "Tout est fait" : `${left} à faire`}</StatusBadge> : null}
      />
      {error ? (
        <Notice tone="danger" live>
          {error}
        </Notice>
      ) : null}
      <div className="surface-card px-4 sm:px-5">
      {data.items.length === 0 ? (
        <div className="flex items-start gap-3 py-4">
          <Check aria-hidden className="mt-0.5 size-5 shrink-0 text-success" />
          <div className="min-w-0">
            <p className="text-[15px] font-semibold text-foreground">Rien à faire cette semaine</p>
            <p className="type-meta">Le club ajoutera ici les actions à mener</p>
          </div>
        </div>
      ) : (
        <ul className="flex flex-col divide-y divide-border">
          {data.items.map((item) => (
            <li key={item.taskId}>
              <label className={cn("flex cursor-pointer items-start gap-3 py-3", pending === item.taskId && "opacity-60")}>
                <input type="checkbox" className="peer sr-only" checked={item.done} disabled={pending === item.taskId} onChange={(e) => toggle(item.taskId, e.target.checked)} />
                <span
                  aria-hidden
                  className={cn(
                    "mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border-[1.5px] transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-accent/40",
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
      </div>
    </section>
  );
}
