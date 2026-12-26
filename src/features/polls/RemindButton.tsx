"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell } from "lucide-react";
import type { PollRemindDto, PollRemindResultDto } from "@/lib/api/polls";
import { Button } from "@/components/ui/Button";
import { Field, FormMessage, Textarea } from "@/components/ui/Field";
import { Portal } from "@/components/ui/Portal";
import { Toast } from "@/components/ui/Toast";
import { plural } from "./format";
import { MAX_REMIND_MESSAGE, remindBlockedLabel, remindError, type ReminderQuota } from "./remind";

export interface RemindClient {
  remind: (pollId: string, body: PollRemindDto) => Promise<PollRemindResultDto>;
}

/**
 * Bouton de relance et sa fenêtre. Désactivé (avec la raison en libellé) tant que le délai
 * de 12 h n'est pas écoulé ou que la limite est atteinte ; les erreurs 409 s'affichent à côté du bouton.
 */
export function RemindButton({ client, pollId, quota, timezone, count, label, categories, licencieIds, variant = "primary", now, onReminded, describeError = remindError }: { client: RemindClient; pollId: string; quota: ReminderQuota; timezone: string; count: number; label: string; categories?: readonly (string | null)[]; licencieIds?: readonly string[]; variant?: "primary" | "secondary"; now?: Date; /** Page chargée dans le navigateur : recharge ses données (sinon la page serveur est rafraîchie). */ onReminded?: () => void; describeError?: typeof remindError }) {
  const router = useRouter();
  const titleId = useId();
  const textRef = useRef<HTMLTextAreaElement>(null);
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Après un 409 REMIND_TOO_SOON, la date du back prime sur celle de la page.
  const [nextAllowedAt, setNextAllowedAt] = useState<string | null>(quota.nextAllowedAt);
  const [used, setUsed] = useState(quota.used);
  const [toast, setToast] = useState<string | null>(null);

  const current: ReminderQuota = { ...quota, used: Math.max(used, quota.used), nextAllowedAt: later(nextAllowedAt, quota.nextAllowedAt) };
  const blocked = remindBlockedLabel(current, now ?? new Date(), timezone);
  const tooLong = message.length > MAX_REMIND_MESSAGE;

  useEffect(() => {
    if (!open) return;
    textRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  async function submit() {
    if (tooLong) return;
    setBusy(true);
    setError(null);
    try {
      const body: PollRemindDto = { ...(categories?.length ? { categories: [...categories] } : {}), ...(licencieIds?.length ? { licencieIds: [...licencieIds] } : {}), ...(message.trim() ? { message: message.trim() } : {}) };
      const result = await client.remind(pollId, body);
      setUsed(result.reminders.used);
      setNextAllowedAt(result.reminders.nextAllowedAt);
      setOpen(false);
      setMessage("");
      setToast(`${plural(result.reminded, "licencié relancé", "licenciés relancés")}`);
      if (onReminded) onReminded();
      else router.refresh();
    } catch (e) {
      const mapped = describeError(e, timezone);
      if (mapped.nextAllowedAt) setNextAllowedAt(mapped.nextAllowedAt);
      setError(mapped.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-1.5">
      <Button variant={variant} icon={<Bell />} disabled={Boolean(blocked) || count === 0} onClick={() => { setError(null); setOpen(true); }}>
        {blocked ?? label}
      </Button>
      {error && !open ? <FormMessage tone="danger">{error}</FormMessage> : null}
      {toast ? <Toast message={toast} /> : null}

      {open ? (
        <Portal>
          <div className="fixed inset-0 z-[70] flex items-end justify-center p-3 sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby={titleId}>
            <button type="button" tabIndex={-1} aria-label="Fermer" onClick={() => setOpen(false)} className="absolute inset-0 cursor-default bg-[rgb(23_23_26/0.32)] [animation:fade-in_var(--duration-base)_var(--ease-out)]" />
            <div className="pb-safe relative flex w-full max-w-md flex-col gap-4 rounded-[var(--radius-xl)] border border-border bg-surface-raised p-5 shadow-4 [animation:rise-in_var(--duration-slow)_var(--ease-out)] sm:p-6">
              <div className="flex flex-col gap-1.5">
                <h2 id={titleId} className="type-section text-foreground">
                  Relancer les sans réponse
                </h2>
                <p className="text-sm text-muted">{plural(count, "personne sera relancée", "personnes seront relancées")}.</p>
              </div>
              <Field label="Message" optional error={tooLong ? `${MAX_REMIND_MESSAGE} caractères au plus.` : undefined} hint={`${message.length} / ${MAX_REMIND_MESSAGE}`}>
                {(props) => <Textarea {...props} ref={textRef} value={message} onChange={(e) => setMessage(e.target.value)} />}
              </Field>
              <p className="type-meta">Relance {Math.min(current.used + 1, current.max)} sur {current.max}. Le message s&apos;affiche en haut du sondage, pour les personnes relancées. La notification ne le montre pas.</p>
              {error ? <FormMessage tone="danger">{error}</FormMessage> : null}
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Button variant="secondary" onClick={() => setOpen(false)}>
                  Annuler
                </Button>
                <Button variant="primary" loading={busy} disabled={tooLong} onClick={submit}>
                  Relancer
                </Button>
              </div>
            </div>
          </div>
        </Portal>
      ) : null}
    </div>
  );
}

function later(a: string | null, b: string | null): string | null {
  if (!a || !b) return a ?? b;
  return Date.parse(a) >= Date.parse(b) ? a : b;
}
