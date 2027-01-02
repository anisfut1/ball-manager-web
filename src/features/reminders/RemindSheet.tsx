"use client";

import { useState } from "react";
import { Copy, Share2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Field, FormMessage, Textarea } from "@/components/ui/Field";
import { Sheet } from "@/components/ui/Sheet";

/** Message facultatif d'une relance ; la notification reste générique. */
export const MAX_REMIND_MESSAGE = 300;

/**
 * LE panneau de relance, le même pour un match, une séance et un sondage
 * (REGLES_UI.md, plan 38) : qui, un message facultatif, le rang de la relance.
 * Rien ne part avant « Envoyer la relance ». Un échec s'écrit ici.
 */
export function RemindSheet({
  open,
  onClose,
  title,
  description,
  quota,
  quotaNote,
  where = "Le message se lit dans l'application, pas dans la notification",
  shareText,
  onSend,
  describeError,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description: string;
  quota: { used: number; max: number };
  /** Ce que compte la limite, quand on ne relance que quelques personnes. */
  quotaNote?: string;
  /** Où le message se lit. */
  where?: string;
  /** Texte à copier ou partager (WhatsApp…) : prénoms seulement. */
  shareText?: string;
  /** Peut lever : `describeError` en fait une phrase. */
  onSend: (message?: string) => Promise<void>;
  describeError: (error: unknown) => string;
}) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const tooLong = message.length > MAX_REMIND_MESSAGE;

  async function send() {
    if (tooLong || busy) return;
    setBusy(true);
    setError(null);
    try {
      await onSend(message.trim() || undefined);
      setMessage("");
      onClose();
    } catch (e) {
      setError(describeError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet
      open={open}
      onClose={() => {
        setError(null);
        onClose();
      }}
      title={title}
      description={description}
      side="bottom"
      footer={
        <div className="flex flex-col gap-2">
          <Button variant="primary" size="lg" loading={busy} disabled={tooLong} onClick={() => void send()}>
            {busy ? "Envoi…" : "Envoyer la relance"}
          </Button>
          {shareText ? <ShareReminder text={shareText} /> : null}
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        <Field label="Message" optional error={tooLong ? `${MAX_REMIND_MESSAGE} caractères au plus` : undefined} hint={message ? `${message.length} sur ${MAX_REMIND_MESSAGE}` : undefined}>
          {(props) => <Textarea {...props} rows={3} value={message} onChange={(e) => setMessage(e.target.value)} />}
        </Field>
        <p className="px-1 text-sm text-muted">
          {where}. Relance {Math.min(quota.used + 1, quota.max)} sur {quota.max}{quotaNote ? `, ${quotaNote}` : ""}.
        </p>
        {error ? <FormMessage tone="danger">{error}</FormMessage> : null}
      </div>
    </Sheet>
  );
}

/** Copier ou partager le texte de relance : possible même quand la relance ne l'est plus. */
export function ShareReminder({ text, size = "lg" }: { text: string; size?: "md" | "lg" }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";
  async function share() {
    if (canShare) return navigator.share({ text }).catch(() => undefined);
    const copied = await (navigator.clipboard?.writeText(text) ?? Promise.reject(new Error("presse-papiers"))).then(
      () => true,
      () => false,
    );
    setState(copied ? "copied" : "failed");
    setTimeout(() => setState("idle"), 2500);
  }
  return (
    <Button size={size} icon={canShare ? <Share2 /> : <Copy />} onClick={() => void share()}>
      {state === "copied" ? "Message copié" : state === "failed" ? "Copie refusée par le navigateur" : canShare ? "Partager le message" : "Copier le message"}
    </Button>
  );
}
