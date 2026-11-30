"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ChevronLeft, ChevronRight, History, ListChecks, Pencil, Plus, Trash2, UserRound, Users } from "lucide-react";
import { StatusBadge } from "@/components/ui/Badge";
import { Button, IconButton } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { useConfirm } from "@/components/ui/Dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { Sheet } from "@/components/ui/Sheet";
import { EmptyState } from "@/components/ui/States";
import { Toast } from "@/components/ui/Toast";
import { ApiError } from "@/lib/api/client";
import { RECURRENCE_LABELS, type CoachTaskDto, type CoachTaskListDto, type CoachTaskRecurrence } from "@/lib/api/coachTasks";
import type { CoachTasksClient } from "./client";
import { CoachTaskHistory } from "./CoachTaskHistory";
import { shiftWeek, weekRangeLabel } from "./week";

const ALL = "__all__";
const RECURRENCES: CoachTaskRecurrence[] = ["once", "weekly", "biweekly", "monthly"];

interface FormState {
  id: string | null;
  title: string;
  notes: string;
  assignee: string;
  recurrence: CoachTaskRecurrence;
  startWeek: string;
}

/** Tâches coachs : création, état de la semaine par coach, modification, suppression. Tout passe par ball-manager-back. */
export function CoachTasksManager({ client, playersHref, initial, timeZone }: { client: CoachTasksClient; playersHref: string | null; initial: CoachTaskListDto; timeZone: string }) {
  const [data, setData] = useState(initial);
  const [week, setWeek] = useState(initial.week);
  const [form, setForm] = useState<FormState | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [confirm, confirmDialog] = useConfirm();
  /** `undefined` : fermé ; `null` : tout le club ; sinon une tâche. */
  const [history, setHistory] = useState<{ id: string; title: string } | null | undefined>(undefined);
  const thisWeek = initial.week;

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  async function reload(target = week) {
    try {
      setData(await client.list(target));
      setWeek(target);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Chargement impossible pour le moment.");
    }
  }

  const coachName = (id: string) => {
    const coach = data.coaches.find((c) => c.id === id);
    return coach ? `${coach.firstName} ${coach.lastName}` : "Licencié non coach";
  };

  function openCreate() {
    setError(null);
    setForm({ id: null, title: "", notes: "", assignee: ALL, recurrence: "weekly", startWeek: week });
  }

  function openEdit(task: CoachTaskDto) {
    setError(null);
    setForm({ id: task.id, title: task.title, notes: task.notes ?? "", assignee: task.licencieId ?? ALL, recurrence: task.recurrence, startWeek: task.startWeek });
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!form) return;
    setSaving(true);
    setError(null);
    const body = { title: form.title, notes: form.notes || null, licencieId: form.assignee === ALL ? null : form.assignee, recurrence: form.recurrence, startWeek: form.startWeek };
    try {
      if (form.id) await client.update(form.id, body);
      else await client.create(body);
      setToast(form.id ? "Tâche modifiée." : "Tâche ajoutée à la checklist des coachs.");
      setForm(null);
      await reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Enregistrement impossible pour le moment.");
    } finally {
      setSaving(false);
    }
  }

  async function remove(task: CoachTaskDto) {
    const ok = await confirm({ title: `Supprimer « ${task.title} » ?`, description: "La tâche disparaît de la checklist des coachs, avec l'historique de ce qui a été coché.", confirmLabel: "Supprimer", destructive: true });
    if (!ok) return;
    try {
      await client.remove(task.id);
      setToast("Tâche supprimée.");
      await reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Suppression impossible pour le moment.");
    }
  }

  const due = data.tasks.filter((t) => t.dueThisWeek);
  const other = data.tasks.filter((t) => !t.dueThisWeek);

  return (
    <div className="flex flex-col gap-6">
      {toast ? <Toast message={toast} /> : null}
      {confirmDialog}
      {error && !form ? (
        <Notice tone="danger" live>
          {error}
        </Notice>
      ) : null}

      {data.coaches.length === 0 ? (
        <Notice tone="warning" title="Aucun coach">
          Coche « Coach » sur les fiches concernées dans la{" "}
          {playersHref ? (
            <a href={playersHref} className="font-semibold underline underline-offset-4">
              liste des joueurs
            </a>
          ) : (
            "liste des joueurs"
          )}{" "}
          pour qu&apos;ils reçoivent leur checklist.
        </Notice>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <IconButton label="Semaine précédente" variant="secondary" onClick={() => reload(shiftWeek(week, -1))}>
            <ChevronLeft />
          </IconButton>
          <p className="type-card min-w-48 text-center">
            Semaine {weekRangeLabel(week)}
            {week === thisWeek ? <span className="type-meta block">Cette semaine</span> : null}
          </p>
          <IconButton label="Semaine suivante" variant="secondary" onClick={() => reload(shiftWeek(week, 1))}>
            <ChevronRight />
          </IconButton>
          {week !== thisWeek ? (
            <Button variant="ghost" size="sm" onClick={() => reload(thisWeek)}>
              Revenir à cette semaine
            </Button>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" icon={<History />} onClick={() => setHistory(null)}>
            Historique
          </Button>
          <Button variant="primary" icon={<Plus />} onClick={openCreate}>
            Nouvelle tâche
          </Button>
        </div>
      </div>

      {data.tasks.length === 0 ? (
        <EmptyState icon={<ListChecks />} title="Aucune tâche" description="Ajoute une première tâche : elle apparaîtra dans la checklist de la semaine des coachs concernés." action={<Button variant="primary" icon={<Plus />} onClick={openCreate}>Nouvelle tâche</Button>} />
      ) : null}

      {due.length ? (
        <section className="flex flex-col gap-3" aria-label="À faire cette semaine">
          <h2 className="type-section">À faire {week === thisWeek ? "cette semaine" : "cette semaine-là"}</h2>
          {due.map((task) => (
            <TaskCard key={task.id} task={task} coachName={coachName} onEdit={() => openEdit(task)} onDelete={() => remove(task)} onHistory={() => setHistory({ id: task.id, title: task.title })} />
          ))}
        </section>
      ) : null}

      {other.length ? (
        <section className="flex flex-col gap-3" aria-label="Pas cette semaine">
          <h2 className="type-section">Pas {week === thisWeek ? "cette semaine" : "cette semaine-là"}</h2>
          {other.map((task) => (
            <TaskCard key={task.id} task={task} coachName={coachName} onEdit={() => openEdit(task)} onDelete={() => remove(task)} onHistory={() => setHistory({ id: task.id, title: task.title })} />
          ))}
        </section>
      ) : null}

      <CoachTaskHistory open={history !== undefined} onClose={() => setHistory(undefined)} load={client.history} timeZone={timeZone} task={history ?? null} coaches={data.coaches} />

      <Sheet open={form !== null} onClose={() => setForm(null)} title={form?.id ? "Modifier la tâche" : "Nouvelle tâche"} description="Elle apparaît dans « Ma checklist de la semaine » des coachs concernés.">
        {form ? (
          <form onSubmit={submit} className="flex flex-col gap-4">
            {error ? (
              <Notice tone="danger" live>
                {error}
              </Notice>
            ) : null}
            <Field label="Tâche" required>
              {(p) => <Input {...p} value={form.title} maxLength={160} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Ex. Saisir les présences de la semaine" />}
            </Field>
            <Field label="Précisions" optional>
              {(p) => <Textarea {...p} value={form.notes} maxLength={1000} onChange={(e) => setForm({ ...form, notes: e.target.value })} />}
            </Field>
            <Field label="Pour qui" hint="« Tous les coachs » inclut aussi les coachs ajoutés plus tard.">
              {(p) => (
                <Select {...p} value={form.assignee} onChange={(e) => setForm({ ...form, assignee: e.target.value })}>
                  <option value={ALL}>Tous les coachs</option>
                  {data.coaches.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.firstName} {c.lastName}
                    </option>
                  ))}
                  {form.assignee !== ALL && !data.coaches.some((c) => c.id === form.assignee) ? <option value={form.assignee}>Licencié non coach</option> : null}
                </Select>
              )}
            </Field>
            <Field label="Récurrence" hint={form.recurrence === "once" ? "Elle reste dans la checklist tant que le coach ne l'a pas cochée." : undefined}>
              {(p) => (
                <Select {...p} value={form.recurrence} onChange={(e) => setForm({ ...form, recurrence: e.target.value as CoachTaskRecurrence })}>
                  {RECURRENCES.map((r) => (
                    <option key={r} value={r}>
                      {RECURRENCE_LABELS[r]}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label={form.recurrence === "once" ? "Semaine" : "À partir de la semaine du"} hint={`Semaine ${weekRangeLabel(mondayOfInput(form.startWeek))}`}>
              {(p) => <Input {...p} type="date" value={form.startWeek} onChange={(e) => e.target.value && setForm({ ...form, startWeek: e.target.value })} />}
            </Field>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setForm(null)}>
                Annuler
              </Button>
              <Button type="submit" variant="primary" loading={saving} disabled={!form.title.trim()}>
                {form.id ? "Enregistrer" : "Ajouter"}
              </Button>
            </div>
          </form>
        ) : null}
      </Sheet>
    </div>
  );
}

/** Lundi de la date saisie (le back fait de même). */
function mondayOfInput(key: string): string {
  const [y, m, d] = key.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  if (Number.isNaN(date.getTime())) return key;
  const offset = (date.getUTCDay() + 6) % 7;
  return new Date(date.getTime() - offset * 86_400_000).toISOString().slice(0, 10);
}

function TaskCard({ task, coachName, onEdit, onDelete, onHistory }: { task: CoachTaskDto; coachName: (id: string) => string; onEdit: () => void; onDelete: () => void; onHistory: () => void }) {
  const done = task.targets.filter((t) => t.done).length;
  return (
    <Card className="flex flex-col gap-3">
      <CardHeader
        as="h3"
        title={task.title}
        description={task.notes ?? undefined}
        actions={
          <>
            <IconButton label="Historique" onClick={onHistory}>
              <History />
            </IconButton>
            <IconButton label="Modifier" onClick={onEdit}>
              <Pencil />
            </IconButton>
            <IconButton label="Supprimer" onClick={onDelete}>
              <Trash2 />
            </IconButton>
          </>
        }
      />
      <div className="flex flex-wrap items-center gap-1.5">
        <StatusBadge size="sm" tone="neutral" icon={task.licencieId ? <UserRound /> : <Users />}>
          {task.licencieId ? coachName(task.licencieId) : "Tous les coachs"}
        </StatusBadge>
        <StatusBadge size="sm" tone="info">
          {RECURRENCE_LABELS[task.recurrence]}
        </StatusBadge>
        {task.targets.length ? (
          <StatusBadge size="sm" tone={done === task.targets.length ? "success" : "warning"}>
            {done}/{task.targets.length} fait
          </StatusBadge>
        ) : null}
      </div>
      {task.targets.length > 0 && (task.licencieId === null || task.targets.length > 1) ? (
        <ul className="flex flex-wrap gap-1.5" aria-label="État par coach">
          {task.targets.map((t) => (
            <li key={t.licencieId}>
              <StatusBadge size="sm" tone={t.done ? "success" : "neutral"}>
                {t.done ? "✓ " : ""}
                {coachName(t.licencieId)}
              </StatusBadge>
            </li>
          ))}
        </ul>
      ) : null}
    </Card>
  );
}
