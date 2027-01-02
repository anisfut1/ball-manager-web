"use client";

import { useEffect, useId, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { StatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { cn } from "@/components/ui/cn";
import { ApiError } from "@/lib/api/client";
import { getMyCoachChecklist, setCoachTaskDone, type MyCoachChecklistDto } from "@/lib/api/coachTasks";
import { weekRangeLabel } from "./week";

/**
 * « Ma checklist » (accueil de l'espace licencié) : tâches que
 * les admins du club ont affectées au coach. Une ligne de carte qui s'ouvre sur place (plan 42). Rien n'est affiché pour un
 * licencié qui n'est pas coach et n'a aucune tâche. Une panne n'empêche pas l'accueil.
 */
export function CoachChecklist({ clubSlug, token, isCoach }: { clubSlug: string; token: string; /** Coach : une panne est signalée (sinon le bloc reste absent, rien n'est attendu). */ isCoach: boolean }) {
  const [data, setData] = useState<MyCoachChecklistDto | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [open, setOpen] = useState(false);
  const bodyId = useId();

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
      <div role="status" className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-3">
        <p className="text-reflow font-medium text-foreground">Ta checklist de la semaine n&apos;a pas pu être chargée</p>
        <Button
          onClick={() => {
            setFailed(false);
            setAttempt((n) => n + 1);
          }}
        >
          Réessayer
        </Button>
      </div>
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

  const left = data.items.filter((i) => !i.done);
  const late = left.filter((i) => i.overdue).length;
  const summary = data.items.length === 0 ? "Rien à faire cette semaine" : left.length === 0 ? "Tout est fait cette semaine" : `${left.length} à faire cette semaine`;

  return (
    <section aria-labelledby={`${bodyId}-title`}>
      <h2 id={`${bodyId}-title`}>
        <button type="button" aria-expanded={open} aria-controls={open ? bodyId : undefined} onClick={() => setOpen(!open)} className="flex min-h-16 w-full items-center gap-3 py-3 text-left">
          <span className="min-w-0 flex-1">
            <span className="block font-semibold text-foreground">Ma checklist</span>
            <span className="text-reflow block text-sm font-normal text-muted">
              {summary}
              {late ? <span className="font-medium text-danger">, {late} en retard</span> : null}
            </span>
          </span>
          <ChevronDown aria-hidden strokeWidth={1.75} className={cn("size-[18px] shrink-0 text-subtle transition-transform duration-150", open && "rotate-180")} />
        </button>
      </h2>
      {open ? (
        <div id={bodyId} className="flex flex-col gap-1 pb-2">
          <p className="text-sm text-muted">Semaine {weekRangeLabel(data.week)}</p>
          {error ? (
            <Notice tone="danger" live>
              {error}
            </Notice>
          ) : null}
          {data.items.length === 0 ? <p className="pb-2 text-sm text-muted">Le club ajoutera ici les actions à mener.</p> : null}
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
        </div>
      ) : null}
    </section>
  );
}
