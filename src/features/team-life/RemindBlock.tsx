"use client";

import { useState } from "react";
import { BellRing, Copy, Share2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { FormMessage, Textarea } from "@/components/ui/Field";
import type { ReminderStatusDto, TeamLifeMatchDto } from "@/lib/api/teamLife";
import { formatDateTime, plural } from "@/features/polls/format";
import { matchTitle, shortDateTime } from "./labels";
import { blockedLabel, MAX_REMIND_MESSAGE, remindFailure } from "./reminders";

/** Texte de relance à partager (WhatsApp…) : prénoms seulement, jamais de coordonnées. */
export function reminderText(kind: "availability" | "convocation", match: Pick<TeamLifeMatchDto, "team" | "opponent" | "startsAt">, firstNames: string[], timezone: string): string {
  const what = kind === "availability" ? "donner vos disponibilités" : "confirmer la convocation";
  return `Rappel : merci de ${what} sur Ball Manager pour ${matchTitle(match)} (${shortDateTime(match.startsAt, timezone)}). En attente : ${firstNames.join(", ")}.`;
}

/**
 * Relance des sans réponse (match ou séance) : notification générique aux joignables,
 * « le coach attend ta réponse » sur l'accueil, et on propose de partager le texte
 * (groupe WhatsApp de l'équipe, SMS…).
 *
 * Sans `reminders` : rendu historique, une relance en un clic. Avec `reminders` : quota
 * (« Relance X sur 3 »), historique replié, message facultatif (lu sur l'accueil des personnes relancées),
 * bouton désactivé avec la date ou la limite, erreurs 409 traduites à côté du bouton.
 * Le sujet est libre : soit `kind` + `match` (texte de match), soit `text` (ex. séance).
 */
export function RemindBlock({
  kind,
  match,
  text: givenText,
  firstNames,
  remindedAt,
  reminders,
  timezone,
  onRemind,
  now,
}: {
  kind?: "availability" | "convocation";
  match?: Pick<TeamLifeMatchDto, "team" | "opponent" | "startsAt">;
  /** Texte à partager quand le sujet n'est pas un match. */
  text?: string;
  firstNames: string[];
  remindedAt: string | null;
  reminders?: ReminderStatusDto;
  timezone: string;
  /** Peut lever : l'erreur est traduite et affichée à côté du bouton. */
  onRemind: (message?: string) => Promise<void>;
  now?: Date;
}) {
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  // Après un 409 REMIND_TOO_SOON, la date du back prime sur celle de la page.
  const [knownNext, setKnownNext] = useState<string | null>(null);
  if (firstNames.length === 0) return null;
  const text = givenText ?? (kind && match ? reminderText(kind, match, firstNames, timezone) : "");
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  const next = knownNext && (!reminders?.nextAllowedAt || Date.parse(knownNext) > Date.parse(reminders.nextAllowedAt)) ? knownNext : (reminders?.nextAllowedAt ?? null);
  const blocked = reminders ? blockedLabel({ used: reminders.used, max: reminders.max, nextAllowedAt: next }, now ?? new Date(), timezone) : null;
  const tooLong = message.length > MAX_REMIND_MESSAGE;
  const history = reminders ? [...reminders.history].sort((a, b) => Date.parse(b.at) - Date.parse(a.at)) : [];

  async function remind() {
    if (tooLong) return;
    setBusy(true);
    setError(null);
    try {
      await onRemind(message.trim() || undefined);
      setMessage("");
    } catch (e) {
      const failure = remindFailure(e, timezone);
      if (failure.nextAllowedAt) setKnownNext(failure.nextAllowedAt);
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  async function share() {
    try {
      if (canShare) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      }
    } catch {
      // Partage annulé par l'utilisateur : rien à faire.
    }
  }

  return (
    <div className="flex flex-col gap-2.5 rounded-[var(--radius-md)] border border-border bg-surface-muted px-3.5 py-3">
      <p className="text-sm text-foreground">
        <span className="font-medium">{firstNames.length} sans réponse</span> : {firstNames.join(", ")}
      </p>
      {remindedAt ? <p className="type-meta">Relancé {shortDateTime(remindedAt, timezone).toLowerCase()}, visible sur leur accueil.</p> : null}
      {reminders && reminders.used > 0 ? (
        <p className="type-meta">
          Relance {Math.min(reminders.used + 1, reminders.max)} sur {reminders.max}
        </p>
      ) : null}
      {reminders ? (
        <details>
          <summary className="cursor-pointer text-[13px] font-medium text-muted hover:text-foreground">Ajouter un message</summary>
          <div className="mt-2 flex flex-col gap-1.5">
            <label htmlFor="remind-message" className="text-[13px] font-medium text-foreground">
              Message (facultatif)
            </label>
            <Textarea id="remind-message" value={message} onChange={(e) => setMessage(e.target.value)} className="min-h-16" aria-invalid={tooLong || undefined} />
            <p className={tooLong ? "text-[13px] font-medium text-danger" : "type-meta"}>
              {tooLong ? `${MAX_REMIND_MESSAGE} caractères au plus. ` : ""}
              {message.length} / {MAX_REMIND_MESSAGE}
            </p>
            <p className="type-meta">Le message s&apos;affiche sur l&apos;accueil des personnes relancées. La notification ne le montre pas.</p>
          </div>
        </details>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant={remindedAt ? "secondary" : "primary"} icon={<BellRing />} loading={busy} disabled={Boolean(blocked) || tooLong} onClick={() => void remind()}>
          {blocked ?? (remindedAt ? "Relancer à nouveau" : `Relancer (${firstNames.length})`)}
        </Button>
        <Button size="sm" variant="ghost" icon={canShare ? <Share2 /> : <Copy />} onClick={() => void share()}>
          {copied ? "Message copié" : canShare ? "Partager le message" : "Copier le message"}
        </Button>
      </div>
      {error ? <FormMessage tone="danger">{error}</FormMessage> : null}
      {history.length > 0 ? (
        <details>
          <summary className="cursor-pointer text-[13px] font-medium text-muted hover:text-foreground">Voir les relances</summary>
          <ul className="mt-2 flex flex-col divide-y divide-border">
            {history.map((entry) => (
              <li key={entry.id} className="flex flex-col gap-0.5 py-2 first:pt-0 last:pb-0">
                <p className="text-sm font-medium text-foreground">
                  {formatDateTime(entry.at, timezone)} · {entry.automatic ? "automatique" : (entry.by?.firstName ?? "Coach")}
                </p>
                <p className="type-meta">{plural(entry.count, "personne relancée", "personnes relancées")}</p>
                {entry.message ? <p className="text-sm text-foreground">«&nbsp;{entry.message}&nbsp;»</p> : null}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}
