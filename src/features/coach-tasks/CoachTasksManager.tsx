"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, ListChecks, Plus } from "lucide-react";
import { StatusBadge } from "@/components/ui/Badge";
import { Button, IconButton } from "@/components/ui/Button";
import { ChoiceSegments } from "@/components/ui/ChoiceSegments";
import { useConfirm } from "@/components/ui/Dialog";
import { FilterBar } from "@/components/ui/FilterBar";
import { FilterOptions } from "@/components/ui/FilterOptions";
import { FormMessage } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { RowLine } from "@/components/ui/RowLine";
import { Sheet } from "@/components/ui/Sheet";
import { EmptyState } from "@/components/ui/States";
import { Toast } from "@/components/ui/Toast";
import { useLatestRef } from "@/components/ui/useLatestRef";
import { ApiError } from "@/lib/api/client";
import type { CoachTaskDto, CoachTaskListDto, CreateCoachTaskDto } from "@/lib/api/coachTasks";
import { todayInTimezone } from "@/lib/timezone";
import { rememberInUrl } from "@/lib/ui/remember-in-url";
import { useToast } from "@/lib/ui/use-toast";
import type { CoachTasksClient } from "./client";
import { coachName, concerns, progressText, targetsOf, taskWho } from "./progress";
import { TaskFormSheet } from "./TaskFormSheet";
import { TaskHistory } from "./TaskHistory";
import { mondayOf, shiftWeek, weekFromParam, weekTitle } from "./week";

const ALL = "";
type Panel = { kind: "new" } | { kind: "task" | "edit" | "history"; id: string };

/**
 * Tâches des coachs (plan 38) : la semaine ou l'historique, un coach ou tous ; toucher une tâche dit qui l'a faite et
 * permet de la changer. `initial` : la semaine demandée par l'adresse. Tout passe par ball-manager-back.
 */
export function CoachTasksManager({ client, playersHref, initial, timeZone }: { client: CoachTasksClient; playersHref: string | null; initial: CoachTaskListDto; timeZone: string }) {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const [data, setData] = useState(initial);
  // Page relue après une écriture : même semaine, plus récente.
  const [read, setRead] = useState(initial);
  if (read !== initial) {
    setRead(initial);
    if (initial.week === data.week) setData(initial);
  }
  const [loading, setLoading] = useState(false);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useToast();
  const latest = useRef(0);
  /** Semaine demandée en dernier : deux appuis rapides avancent de deux semaines. */
  const wanted = useRef(initial.week);

  const { week, coaches } = data;
  const thisWeek = mondayOf(todayInTimezone(timeZone));
  const view = params.get("vue") === "historique" ? "history" : "week";
  const asked = params.get("coach") ?? ALL;
  const coachId = coaches.some((c) => c.id === asked) ? asked : null;

  /** La semaine affichée ne change qu'une fois l'autre lue ; une réponse en retard ne compte pas. */
  async function show(target: string) {
    const request = ++latest.current;
    wanted.current = target;
    setLoading(true);
    setError(null);
    try {
      const next = await client.list(target);
      if (request !== latest.current) return;
      setData(next);
      rememberInUrl({ semaine: target === thisWeek ? null : target });
    } catch (err) {
      if (request !== latest.current) return;
      wanted.current = week;
      setError(err instanceof ApiError ? err.message : target === week ? "La liste n'a pas pu être relue." : "Cette semaine n'a pas pu être lue.");
    } finally {
      if (request === latest.current) setLoading(false);
    }
  }

  // « Retour » peut rendre une page gardée en mémoire : l'adresse dit quelle semaine montrer. Et une page quittée ne
  // réécrit plus l'adresse de la suivante.
  const arrival = useRef(weekFromParam(params.get("semaine")) ?? thisWeek);
  const showLatest = useLatestRef(show);
  useEffect(() => {
    if (arrival.current !== wanted.current) void showLatest.current(arrival.current);
    const requests = latest;
    return () => {
      requests.current += 1;
    };
  }, [showLatest]);

  async function done(message: string) {
    setPanel(null);
    setToast(message);
    await show(week);
    // Next garde la page 30 s : sans cela, « Retour » ramènerait la liste d'avant.
    router.refresh();
  }

  const mine = data.tasks.filter((task) => concerns(task, coachId));
  const due = mine.filter((task) => task.dueThisWeek);
  const other = mine.filter((task) => !task.dueThisWeek);
  const targets = due.flatMap((task) => targetsOf(task, coachId));
  const finished = targets.filter((t) => t.done).length;
  const summary = targets.length === 0 ? "Rien à faire" : finished === targets.length ? "Tout est fait" : `${finished} ${finished > 1 ? "faites" : "faite"} sur ${targets.length}`;
  const opened = panel && panel.kind !== "new" ? (data.tasks.find((task) => task.id === panel.id) ?? null) : null;
  const options = [{ value: ALL, label: "Tous les coachs" }, ...coaches.map((c) => ({ value: c.id, label: `${c.firstName} ${c.lastName}` }))];

  const rows = (tasks: CoachTaskDto[]) => (
    <ul className="surface-card divide-y divide-border px-5 sm:px-6">
      {tasks.map((task) => (
        <RowLine key={task.id} title={task.title} detail={taskWho(task, coaches)} onOpen={() => setPanel({ kind: "task", id: task.id })}>
          {task.dueThisWeek && task.targets.length ? <Progress task={task} coachId={coachId} text={progressText(task, coaches)} /> : null}
        </RowLine>
      ))}
    </ul>
  );

  return (
    <div className="flex flex-col gap-5">
      {toast ? <Toast message={toast} /> : null}
      {coaches.length === 0 ? (
        <Notice tone="warning" title="Aucun coach">
          Le rôle « Coach » se donne dans la fiche d&apos;une personne, depuis la{" "}
          {playersHref ? (
            <Link href={playersHref} className="font-medium text-foreground underline underline-offset-4">
              liste des joueurs
            </Link>
          ) : (
            "liste des joueurs"
          )}
          . Les coachs reçoivent alors leur liste.
        </Notice>
      ) : null}

      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:gap-4">
        <ChoiceSegments
          label="Affichage"
          value={view}
          onChange={(next) => rememberInUrl({ vue: next === "history" ? "historique" : null })}
          className="lg:w-[17rem]"
          items={[
            { value: "week", label: "Semaine" },
            { value: "history", label: "Historique" },
          ]}
        />
        <FilterBar
          label={options.find((option) => option.value === (coachId ?? ALL))!.label}
          resetHref={coachId ? `${pathname}${withoutCoach(params)}` : null}
          add={
            <IconButton label="Nouvelle tâche" variant="primary" size="lg" onClick={() => setPanel({ kind: "new" })}>
              <Plus />
            </IconButton>
          }
        >
          {(close) => <FilterOptions label="Coach" value={coachId ?? ALL} options={options} onDone={close} onChange={(value) => rememberInUrl({ coach: value || null })} />}
        </FilterBar>
        {view === "week" ? (
          <nav aria-label="Choisir la semaine" aria-busy={loading} className="flex flex-col items-center gap-1 lg:ml-auto lg:w-[21.5rem]">
            <div className="flex w-full items-center gap-2">
              <IconButton label="Semaine précédente" className="bg-surface-raised text-foreground" onClick={() => void show(shiftWeek(wanted.current, -1))}>
                <ChevronLeft />
              </IconButton>
              <p aria-live="polite" className="min-w-0 flex-1 text-center leading-tight">
                <span className="block text-lg font-semibold tracking-[-0.024em] text-foreground">{weekTitle(week)}</span>
                <span className="text-sm text-muted">{summary}</span>
              </p>
              <IconButton label="Semaine suivante" className="bg-surface-raised text-foreground" onClick={() => void show(shiftWeek(wanted.current, 1))}>
                <ChevronRight />
              </IconButton>
            </div>
            {week !== thisWeek ? (
              <Button variant="ghost" size="sm" className="min-h-11 md:min-h-9" onClick={() => void show(thisWeek)}>
                Revenir à cette semaine
              </Button>
            ) : null}
          </nav>
        ) : null}
      </div>

      {error ? (
        <Notice tone="danger" live>
          {error}
        </Notice>
      ) : null}

      {view === "history" ? (
        <TaskHistory load={client.history} timeZone={timeZone} coachId={coachId} />
      ) : mine.length === 0 ? (
        <EmptyState icon={<ListChecks />} title={data.tasks.length ? "Aucune tâche pour ce coach" : "Aucune tâche"} description="Une tâche ajoutée avec « + » apparaît dans la liste de la semaine des coachs concernés." action={data.tasks.length ? <Button onClick={() => rememberInUrl({ coach: null })}>Tout afficher</Button> : null} />
      ) : (
        <>
          {due.length ? rows(due) : <EmptyState compact icon={<ListChecks />} title={week === thisWeek ? "Rien à faire cette semaine" : "Rien à faire cette semaine-là"} />}
          {other.length ? (
            <section aria-labelledby="tasks-other" className="flex flex-col gap-3 pt-3">
              <header className="flex items-baseline justify-between gap-4 px-1">
                <h2 id="tasks-other" className="type-section text-foreground">
                  {week === thisWeek ? "Pas cette semaine" : "Pas cette semaine-là"}
                </h2>
                <span className="type-numeric text-sm text-muted">{other.length}</span>
              </header>
              {rows(other)}
            </section>
          ) : null}
        </>
      )}

      {panel?.kind === "new" || (panel?.kind === "edit" && opened) ? (
        <TaskFormSheet
          key={opened?.id ?? "new"}
          task={opened}
          coaches={coaches}
          week={week}
          coachId={coachId}
          onClose={() => setPanel(opened ? { kind: "task", id: opened.id } : null)}
          onSave={async (body) => {
            if (opened) await client.update(opened.id, body);
            else await client.create(body as CreateCoachTaskDto);
            void done(opened ? "Tâche modifiée" : "Tâche ajoutée à la liste des coachs");
          }}
        />
      ) : null}
      {panel?.kind === "task" && opened ? (
        <TaskSheet
          task={opened}
          coaches={coaches}
          timeZone={timeZone}
          week={week}
          onClose={() => setPanel(null)}
          onEdit={() => setPanel({ kind: "edit", id: opened.id })}
          onHistory={() => setPanel({ kind: "history", id: opened.id })}
          onRemove={async () => {
            await client.remove(opened.id).catch((err: unknown) => {
              // Déjà supprimée ailleurs : le résultat voulu est là.
              if (!(err instanceof ApiError && err.isNotFound)) throw err;
            });
            void done("Tâche supprimée");
          }}
        />
      ) : null}
      <Sheet open={panel?.kind === "history" && opened !== null} onClose={() => setPanel(opened ? { kind: "task", id: opened.id } : null)} title="Historique" description={opened ? `${opened.title}${coachId ? `, ${coachName(coaches, coachId)}` : ""}` : undefined}>
        {opened ? <TaskHistory load={client.history} timeZone={timeZone} taskId={opened.id} coachId={coachId} /> : null}
      </Sheet>
    </div>
  );
}

function withoutCoach(params: { toString(): string }): string {
  const next = new URLSearchParams(params.toString());
  next.delete("coach");
  return next.size ? `?${next}` : "";
}

/** Avancement d'une tâche : une barre et une phrase pour tous, un état quand on regarde un seul coach. */
function Progress({ task, coachId, text }: { task: CoachTaskDto; coachId: string | null; text: string }) {
  const targets = targetsOf(task, coachId);
  const done = targets.filter((t) => t.done).length;
  if (coachId || targets.length === 1) {
    return (
      <StatusBadge size="sm" tone={done ? "success" : "warning"}>
        {done ? "Faite" : "À faire"}
      </StatusBadge>
    );
  }
  return (
    <span className="mt-2 flex flex-col gap-1.5">
      <span aria-hidden className="block h-1.5 overflow-hidden rounded-full bg-surface-sunken">
        <span className="block h-full rounded-full bg-foreground" style={{ width: `${(done / targets.length) * 100}%` }} />
      </span>
      <span className="text-sm text-foreground">{text}</span>
    </span>
  );
}

function TaskSheet({ task, coaches, timeZone, week, onClose, onEdit, onHistory, onRemove }: { task: CoachTaskDto; coaches: CoachTaskListDto["coaches"]; timeZone: string; week: string; onClose: () => void; onEdit: () => void; onHistory: () => void; onRemove: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  /** Question ouverte : le panneau ne se ferme pas, mais le bouton reste actif pour retrouver le focus. */
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirm, confirmDialog] = useConfirm();

  async function remove() {
    setAsking(true);
    setError(null);
    const ok = await confirm({ title: `Supprimer « ${task.title} » ?`, description: "La tâche disparaît de la liste des coachs, avec l'historique de ce qui a été coché.", confirmLabel: "Supprimer la tâche", destructive: true });
    setAsking(false);
    if (!ok) return;
    setBusy(true);
    try {
      await onRemove();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Suppression impossible pour le moment.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Sheet
        open
        onClose={() => (busy || asking ? undefined : onClose())}
        title={task.title}
        description={taskWho(task, coaches)}
        footer={
          <div className="flex flex-col gap-2">
            <Button variant="primary" size="lg" disabled={busy} onClick={onEdit}>
              Modifier
            </Button>
            <Button size="lg" disabled={busy} onClick={onHistory}>
              Historique de cette tâche
            </Button>
            <Button variant="danger-ghost" size="lg" loading={busy} onClick={() => void remove()}>
              Supprimer
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-5">
          {error ? <FormMessage tone="danger">{error}</FormMessage> : null}
          {task.notes ? <p className="text-reflow whitespace-pre-line text-base text-foreground">{task.notes}</p> : null}
          {task.dueThisWeek && task.targets.length ? (
            <section aria-labelledby="task-who" className="flex flex-col gap-1">
              <h3 id="task-who" className="text-sm font-semibold text-muted">
                Semaine du {weekTitle(week)}
              </h3>
              <ul className="divide-y divide-border">
                {[...task.targets]
                  .sort((a, b) => Number(a.done) - Number(b.done))
                  .map((target) => (
                    <li key={target.licencieId} className="flex items-center justify-between gap-4 py-3">
                      <span className="text-reflow min-w-0">
                        <span className="block text-base font-semibold tracking-[-0.02em] text-foreground">{coachName(coaches, target.licencieId)}</span>
                        {target.done && target.doneAt ? <span className="block text-sm text-muted">{new Date(target.doneAt).toLocaleString("fr-FR", { timeZone, weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}</span> : null}
                      </span>
                      <StatusBadge size="sm" tone={target.done ? "success" : "warning"}>
                        {target.done ? "Faite" : "À faire"}
                      </StatusBadge>
                    </li>
                  ))}
              </ul>
            </section>
          ) : (
            <p className="text-base text-muted">Pas à faire la semaine du {weekTitle(week)}.</p>
          )}
        </div>
      </Sheet>
      {confirmDialog}
    </>
  );
}
