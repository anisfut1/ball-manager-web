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
  /** Question ouverte : le panneau ne se ferme pas, mais le bouton reste actif pour retrouver le focus. */
  const [asking, setAsking] = useState(false);
  const tooEarly = Boolean(from && resumeOn) && (resumeOn <= from ? "La reprise doit être après le début de la pause." : resumeOn <= today && "La reprise doit être après aujourd'hui.");
  const [error, setError] = useState<string | null>(null);
  const [confirm, confirmDialog] = useConfirm();

  async function end() {
    setAsking(true);
    setError(null);
    const ok = await confirm(
      pause?.active
        ? { title: "Reprendre les rappels maintenant ?", description: "Les rappels automatiques repartent pour tout le club, familles et coachs.", confirmLabel: "Reprendre les rappels" }
        : { title: "Annuler la pause ?", description: "Les rappels automatiques continueront pendant ces dates.", confirmLabel: "Annuler la pause", cancelLabel: "Retour" },
    );
    setAsking(false);
    if (!ok) return;
    setEnding(true);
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
      locked={ending || asking}
      submitLabel={pause ? "Enregistrer" : "Mettre en pause"}
      problem={() => {
        if (!from || !resumeOn) return "Choisissez le début de la pause et la date de reprise.";
        return tooEarly ? "La date de reprise est à corriger." : null;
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
        <Field label="Reprise le" hint="Les rappels repartent ce jour-là" error={tooEarly || undefined}>{(props) => <Input {...props} type="date" min={addDaysToDateString(from > today ? from : today, 1)} value={resumeOn} onChange={(e) => setResumeOn(e.target.value)} />}</Field>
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
