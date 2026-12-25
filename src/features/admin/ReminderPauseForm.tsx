"use client";

import { useState, type FormEvent } from "react";
import { BellOff, Play } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Field, FormMessage, Input } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { browserApi } from "@/lib/api/browserClient";
import { ApiError } from "@/lib/api/client";
import type { ReminderPauseDto } from "@/lib/api/reminderPause";
import { addDaysToDateString } from "@/lib/timezone";

const dayLabel = (date: string) => new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));

function errorText(error: unknown): string {
  if (error instanceof ApiError && error.status === 400) return error.message;
  if (error instanceof ApiError && error.isForbidden) return "Vous n'avez pas les droits pour modifier la pause.";
  return "Enregistrement impossible. Réessayez.";
}

/** Pause des rappels automatiques pendant les vacances. `today` : date du jour dans le fuseau du club. */
export function ReminderPauseForm({ clubId, today, initialPause }: { clubId: string; today: string; initialPause: ReminderPauseDto | null }) {
  const [pause, setPause] = useState(initialPause);
  const [from, setFrom] = useState(initialPause?.from ?? today);
  const [resumeOn, setResumeOn] = useState(initialPause?.resumeOn ?? "");
  const [busy, setBusy] = useState<"save" | "resume" | null>(null);
  const [message, setMessage] = useState<{ tone: "success" | "danger"; text: string } | null>(null);

  async function run(action: "save" | "resume", work: () => Promise<string>) {
    setBusy(action);
    setMessage(null);
    try {
      setMessage({ tone: "success", text: await work() });
    } catch (error) {
      setMessage({ tone: "danger", text: errorText(error) });
    } finally {
      setBusy(null);
    }
  }

  function save(event: FormEvent) {
    event.preventDefault();
    if (!from || !resumeOn) {
      setMessage({ tone: "danger", text: "Choisissez le début de la pause et la date de reprise." });
      return;
    }
    if (resumeOn <= from) {
      setMessage({ tone: "danger", text: "La reprise doit être après le début de la pause." });
      return;
    }
    void run("save", async () => {
      setPause(await browserApi.reminderPause.set(clubId, { from, resumeOn }));
      return "Pause enregistrée.";
    });
  }

  const resume = () =>
    run("resume", async () => {
      await browserApi.reminderPause.end(clubId);
      const cancelled = pause && !pause.active;
      setPause(null);
      setFrom(today);
      setResumeOn("");
      return cancelled ? "Pause annulée." : "Les rappels ont repris.";
    });

  return (
    <form onSubmit={save} noValidate className="flex flex-col gap-5">
      {pause ? (
        <Notice
          tone="warning"
          icon={<BellOff />}
          title={pause.active ? `Rappels en pause, reprise le ${dayLabel(pause.resumeOn)}` : `Pause prévue du ${dayLabel(pause.from)}, reprise le ${dayLabel(pause.resumeOn)}`}
          action={
            <Button variant="secondary" size="sm" icon={<Play />} loading={busy === "resume"} disabled={busy !== null} onClick={() => void resume()}>
              {pause.active ? "Reprendre maintenant" : "Annuler la pause"}
            </Button>
          }
        >
          Les convocations et les matchs déplacés ou annulés sont toujours envoyés.
        </Notice>
      ) : null}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Début de la pause">{(props) => <Input {...props} type="date" value={from} onChange={(e) => setFrom(e.target.value)} />}</Field>
        <Field label="Reprise le" hint="Les rappels repartent ce jour-là">
          {(props) => <Input {...props} type="date" min={addDaysToDateString(from > today ? from : today, 1)} value={resumeOn} onChange={(e) => setResumeOn(e.target.value)} />}
        </Field>
      </div>
      <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
        <Button type="submit" variant="primary" icon={<BellOff />} loading={busy === "save"} disabled={busy !== null}>
          {pause ? "Modifier la pause" : "Mettre en pause"}
        </Button>
        {message ? <FormMessage tone={message.tone}>{message.text}</FormMessage> : null}
      </div>
    </form>
  );
}
