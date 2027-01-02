"use client";

import { useState, type ReactNode } from "react";
import { RotateCcw } from "lucide-react";
import type { PollDto } from "@/lib/api/polls";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { Field, FormMessage, Input } from "@/components/ui/Field";
import { cn } from "@/components/ui/cn";
import { useClubTimeHint } from "@/lib/ui/club-time";
import { useSay } from "@/lib/ui/tone";
import { zonedIso } from "@/features/derogation-requests/labels";
import { dateKeyOf, timeOf } from "@/features/team-life/labels";
import { closesAtFromPreset, REOPEN_PRESETS, reopenChoice, reopenErrorMessage, type ReopenPresetId } from "./reopen";

type Mode = "keep" | "new";

/** Bouton « Rouvrir » et sa boîte de dialogue : garder la date de fin d'origine (si elle est à venir) ou en choisir une nouvelle. */
export function ReopenPollAction({ pollId, closesAt, timezone, reopen, onReopened, trigger, describeError }: { pollId: string; closesAt: string; timezone: string; reopen: (pollId: string, closesAt?: string) => Promise<PollDto>; onReopened: () => void; /** Autre déclencheur que le bouton gris. */ trigger?: (open: () => void) => ReactNode; describeError?: (error: unknown) => string }) {
  const clubTime = useClubTimeHint(timezone);
  const say = useSay();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>("new");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const now = new Date();
  const choice = reopenChoice({ closesAt }, now, timezone);
  const chosen = date && time ? zonedIso(date, time, timezone) : null;
  const chosenInFuture = chosen !== null && new Date(chosen).getTime() > now.getTime();
  const needsDate = mode === "new";
  const disabled = needsDate && !chosenInFuture;

  function show() {
    setMode(reopenChoice({ closesAt }, new Date(), timezone).canKeep ? "keep" : "new");
    setDate("");
    setTime("");
    setError(null);
    setOpen(true);
  }

  function preset(id: ReopenPresetId) {
    const iso = closesAtFromPreset(id, new Date());
    setDate(dateKeyOf(iso, timezone));
    setTime(timeOf(iso, timezone));
    setError(null);
  }

  async function confirm() {
    if (busy) return;
    if (needsDate && (!chosen || new Date(chosen).getTime() <= Date.now())) return;
    setBusy(true);
    setError(null);
    try {
      // « Garder » : aucun `closesAt`, le back conserve la date d'origine.
      if (needsDate && chosen) await reopen(pollId, chosen);
      else await reopen(pollId);
      setOpen(false);
      onReopened();
    } catch (e) {
      setError((describeError ?? ((cause) => reopenErrorMessage(cause, say)))(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {trigger ? (
        trigger(show)
      ) : (
        <Button variant="secondary" icon={<RotateCcw />} onClick={show}>
          Rouvrir
        </Button>
      )}
      <ConfirmDialog
        open={open}
        title="Rouvrir ce sondage ?"
        description={
          <div className="flex flex-col gap-4">
            <p>Chacun pourra de nouveau répondre. Les réponses reçues sont gardées. Ceux qui n&apos;ont pas répondu seront prévenus.</p>
            {choice.canKeep ? (
              <div role="radiogroup" aria-label="Date de fin" className="flex flex-col">
                <ModeOption checked={mode === "keep"} onSelect={() => setMode("keep")} label={choice.keepLabel!} />
                <ModeOption checked={mode === "new"} onSelect={() => setMode("new")} label="Choisir une nouvelle date" />
              </div>
            ) : (
              <p className="font-medium text-foreground">La date de fin d&apos;origine est passée : {say("choisis", "choisissez")} une nouvelle date.</p>
            )}
            {needsDate ? (
              <div className="flex flex-col gap-3">
                <div role="group" aria-label="Raccourcis" className="flex flex-wrap gap-2">
                  {REOPEN_PRESETS.map((p) => (
                    <Button key={p.id} variant="secondary" size="sm" onClick={() => preset(p.id)}>
                      {p.label}
                    </Button>
                  ))}
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Date de fin" required hint={clubTime}>
                    {(props) => <Input {...props} type="date" value={date} onChange={(e) => setDate(e.target.value)} />}
                  </Field>
                  <Field label="Heure de fin" required>
                    {(props) => <Input {...props} type="time" value={time} onChange={(e) => setTime(e.target.value)} />}
                  </Field>
                </div>
                {chosen && !chosenInFuture ? <p className="text-[13px] font-medium text-danger">La date de fin doit être à venir.</p> : null}
              </div>
            ) : null}
            {error ? <FormMessage tone="danger">{error}</FormMessage> : null}
          </div>
        }
        confirmLabel="Rouvrir"
        confirmDisabled={disabled}
        confirmLoading={busy}
        onConfirm={confirm}
        onCancel={() => {
          if (!busy) setOpen(false);
        }}
      />
    </>
  );
}

function ModeOption({ checked, onSelect, label }: { checked: boolean; onSelect: () => void; label: string }) {
  return (
    <label className={cn("flex min-h-11 cursor-pointer items-center gap-3 py-2")}>
      <input type="radio" name="reopen-mode" checked={checked} onChange={onSelect} className="size-[18px] shrink-0 cursor-pointer accent-[var(--foreground)]" />
      <span className="text-sm font-medium text-foreground">{label}</span>
    </label>
  );
}
