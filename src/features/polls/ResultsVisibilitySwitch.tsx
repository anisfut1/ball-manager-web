"use client";

import { useState } from "react";
import { cn } from "@/components/ui/cn";
import { FormMessage } from "@/components/ui/Field";
import { Switch } from "@/components/ui/Switch";
import type { PollResultsVisibility } from "@/lib/api/polls";

/** Interrupteur d'un sondage envoyé ou clos : les totaux deviennent visibles (ou non) de ceux qui ont répondu, tout de suite. */
export function ResultsVisibilitySwitch({ value, save, bare = false, label = "Montrer les résultats aux répondants", failure = "Le réglage n'a pas été enregistré. Réessayez dans un instant." }: { value: PollResultsVisibility; save: (next: PollResultsVisibility) => Promise<unknown>; /** Déjà dans une carte. */ bare?: boolean; label?: string; failure?: string }) {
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
    } catch {
      setCurrent(previous);
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className={cn("flex flex-col gap-2", !bare && "surface-card px-4 py-3 sm:px-6")}>
      <Switch label={label} description="Les totaux seulement, jamais les noms." checked={current === "respondents"} disabled={saving} onChange={(on) => void change(on)} />
      {failed ? <FormMessage tone="danger">{failure}</FormMessage> : null}
    </div>
  );
}
