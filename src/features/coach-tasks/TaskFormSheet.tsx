"use client";

import { useState } from "react";
import { Field, Input, Select, Textarea } from "@/components/ui/Field";
import { FormSheet } from "@/components/ui/FormSheet";
import { RECURRENCE_LABELS, type CoachTaskDto, type CoachTaskListDto, type CoachTaskRecurrence, type CreateCoachTaskDto, type UpdateCoachTaskDto } from "@/lib/api/coachTasks";
import { changedFields } from "@/lib/changed-fields";
import { mondayOf, weekRangeLabel } from "./week";

const ALL = "__all__";
const RECURRENCES: CoachTaskRecurrence[] = ["once", "weekly", "biweekly", "monthly"];

interface TaskForm {
  title: string;
  notes: string;
  assignee: string;
  recurrence: CoachTaskRecurrence;
  startWeek: string;
}

const bodyOf = (form: TaskForm) => ({ title: form.title.trim(), notes: form.notes.trim() || null, licencieId: form.assignee === ALL ? null : form.assignee, recurrence: form.recurrence, startWeek: form.startWeek });

/** Nouvelle tâche (`task` nul) ou modification. `week` : semaine affichée, proposée au départ. */
export function TaskFormSheet({ task, coaches, week, coachId, onSave, onClose }: { task: CoachTaskDto | null; coaches: CoachTaskListDto["coaches"]; week: string; /** Coach affiché par le filtre, proposé d'avance. */ coachId: string | null; /** Modification : seulement les champs changés, pour ne pas remettre ce qu'un autre administrateur vient de corriger. */ onSave: (body: CreateCoachTaskDto | UpdateCoachTaskDto) => Promise<void>; onClose: () => void }) {
  const [start] = useState<TaskForm>({ title: task?.title ?? "", notes: task?.notes ?? "", assignee: (task ? task.licencieId : coachId) ?? ALL, recurrence: task?.recurrence ?? "weekly", startWeek: task?.startWeek ?? week });
  const [form, setForm] = useState(start);
  const set = (patch: Partial<typeof form>) => setForm({ ...form, ...patch });
  return (
    <FormSheet
      title={task ? "Modifier la tâche" : "Nouvelle tâche"}
      description="Elle apparaît dans « Ma checklist », sur l'accueil des coachs concernés"
      dirty={Object.keys(changedFields(start, form)).length > 0}
      create={!task}
      submitLabel={task ? "Enregistrer" : "Ajouter"}
      failure="Enregistrement impossible pour le moment."
      problem={() => (!form.title.trim() ? "Il manque le nom de la tâche." : form.startWeek ? null : "Il manque la semaine.")}
      onSave={() => onSave(task ? changedFields(bodyOf(start), bodyOf(form)) : bodyOf(form))}
      onClose={onClose}
    >
      <Field label="Tâche" required>
        {(p) => <Input {...p} value={form.title} maxLength={160} onChange={(e) => set({ title: e.target.value })} placeholder="Saisir les présences de la semaine" />}
      </Field>
      <Field label="Précisions" optional>
        {(p) => <Textarea {...p} value={form.notes} maxLength={1000} onChange={(e) => set({ notes: e.target.value })} />}
      </Field>
      <Field label="Pour qui" hint="« Tous les coachs » inclut aussi les coachs ajoutés plus tard">
        {(p) => (
          <Select {...p} value={form.assignee} onChange={(e) => set({ assignee: e.target.value })}>
            <option value={ALL}>Tous les coachs</option>
            {coaches.map((c) => (
              <option key={c.id} value={c.id}>
                {c.firstName} {c.lastName}
              </option>
            ))}
            {form.assignee !== ALL && !coaches.some((c) => c.id === form.assignee) ? <option value={form.assignee}>Une personne qui n&apos;est plus coach</option> : null}
          </Select>
        )}
      </Field>
      <Field label="Répétition" hint={form.recurrence === "once" ? "Elle reste dans la liste tant que le coach ne l'a pas cochée" : undefined}>
        {(p) => (
          <Select {...p} value={form.recurrence} onChange={(e) => set({ recurrence: e.target.value as CoachTaskRecurrence })}>
            {RECURRENCES.map((r) => (
              <option key={r} value={r}>
                {RECURRENCE_LABELS[r]}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <Field label={form.recurrence === "once" ? "Semaine" : "À partir de la semaine"} hint={form.startWeek ? `Semaine ${weekRangeLabel(mondayOf(form.startWeek))}` : undefined}>
        {(p) => <Input {...p} type="date" value={form.startWeek} onChange={(e) => set({ startWeek: e.target.value })} />}
      </Field>
    </FormSheet>
  );
}
