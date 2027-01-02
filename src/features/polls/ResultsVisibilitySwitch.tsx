"use client";

import { useState } from "react";
import { FormMessage } from "@/components/ui/Field";
import { Switch } from "@/components/ui/Switch";
import { useSay } from "@/lib/ui/tone";
import type { PollResultsVisibility } from "@/lib/api/polls";

/** Interrupteur d'un sondage envoyé ou clos : les totaux deviennent visibles (ou non) de ceux qui ont répondu, tout de suite. */
export function ResultsVisibilitySwitch({ value, save, onSaved, label = "Montrer les résultats à ceux qui ont répondu" }: { value: PollResultsVisibility; save: (next: PollResultsVisibility) => Promise<unknown>; onSaved?: () => void; label?: string }) {
  const say = useSay();
  const [current, setCurrent] = useState(value);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  async function change(on: boolean) {
    const previous = current;
    const next = on ? "respondents" : "staff";
    setCurrent(next);
    setSaving(true);
    setFailed(false);
    try {
      await save(next);
      onSaved?.();
    } catch {
      setCurrent(previous);
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <Switch label={label} description="Les totaux seulement, jamais les noms." checked={current === "respondents"} disabled={saving} onChange={(on) => void change(on)} />
      {failed ? <FormMessage tone="danger">{say("Le réglage n'a pas été enregistré. Réessaie dans un instant.", "Le réglage n'a pas été enregistré. Réessayez dans un instant.")}</FormMessage> : null}
    </div>
  );
}
