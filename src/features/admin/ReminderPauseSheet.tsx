"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/Dialog";
import { Field, FormMessage, Input } from "@/components/ui/Field";
import { FormSheet } from "@/components/ui/FormSheet";
import { browserApi } from "@/lib/api/browserClient";
import { ApiError } from "@/lib/api/client";
import type { ReminderPauseDto } from "@/lib/api/reminderPause";
import { addDaysToDateString } from "@/lib/timezone";
import { pauseText } from "./reminder-pause";

/** Mettre les rappels en pause, changer les dates, ou reprendre. `today` : date du jour dans le fuseau du club. */
export function ReminderPauseSheet({ clubId, today, pause, onClose, onChanged }: { clubId: string; today: string; pause: ReminderPauseDto | null; onClose: () => void; onChanged: (pause: ReminderPauseDto | null, message: string) => void }) {
  const start = { from: pause?.from ?? today, resumeOn: pause?.resumeOn ?? "" };
  const [from, setFrom] = useState(start.from);
  const [resumeOn, setResumeOn] = useState(start.resumeOn);
  const [ending, setEnding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirm, confirmDialog] = useConfirm();

  async function end() {
    setEnding(true);
    setError(null);
    const ok = await confirm(
      pause?.active
        ? { title: "Reprendre les rappels maintenant ?", description: "Les rappels automatiques repartent pour tout le club, familles et coachs.", confirmLabel: "Reprendre les rappels" }
        : { title: "Annuler la pause ?", description: "Les rappels automatiques continueront pendant ces dates.", confirmLabel: "Annuler la pause" },
    );
    if (!ok) {
      setEnding(false);
      return;
    }
    try {
      await browserApi.reminderPause.end(clubId);
      onChanged(null, pause?.active ? "Les rappels ont repris" : "Pause annulée");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Reprise impossible. Réessayez.");
      setEnding(false);
    }
  }

  return (
    <FormSheet
      title={pause ? "Pause des rappels" : "Mettre les rappels en pause ?"}
      description={pause ? pauseText(pause) : undefined}
      dirty={from !== start.from || resumeOn !== start.resumeOn}
      create={!pause}
      locked={ending}
      submitLabel={pause ? "Enregistrer" : "Mettre en pause"}
      problem={() => {
        if (!from || !resumeOn) return "Choisissez le début de la pause et la date de reprise.";
        if (resumeOn <= from) return "La reprise doit être après le début de la pause.";
        return resumeOn <= today ? "La reprise doit être après aujourd'hui." : null;
      }}
      onSave={async () => {
        onChanged(await browserApi.reminderPause.set(clubId, { from, resumeOn }), "Pause enregistrée");
      }}
      onClose={onClose}
    >
      {confirmDialog}
      <p className="text-base leading-snug text-muted">Plus aucun rappel automatique pour tout le club, familles et coachs. Les convocations et les matchs déplacés ou annulés partent toujours.</p>
      <div className="grid grid-cols-1 gap-4 min-[360px]:grid-cols-2">
        <Field label="Du">{(props) => <Input {...props} type="date" value={from} onChange={(e) => setFrom(e.target.value)} />}</Field>
        <Field label="Reprise le">{(props) => <Input {...props} type="date" min={addDaysToDateString(from > today ? from : today, 1)} value={resumeOn} onChange={(e) => setResumeOn(e.target.value)} />}</Field>
      </div>
      {pause ? (
        <div className="flex flex-col items-start gap-2 border-t border-border pt-5">
          <Button loading={ending} onClick={() => void end()}>
            {pause.active ? "Reprendre maintenant" : "Annuler la pause"}
          </Button>
          {error ? <FormMessage tone="danger">{error}</FormMessage> : null}
        </div>
      ) : null}
    </FormSheet>
  );
}
