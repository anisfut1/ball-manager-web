"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell } from "lucide-react";
import type { PollRemindDto, PollRemindResultDto } from "@/lib/api/polls";
import { Button } from "@/components/ui/Button";
import { Toast } from "@/components/ui/Toast";
import { RemindSheet } from "@/features/reminders/RemindSheet";
import { ApiError } from "@/lib/api/errors";
import { joinNames } from "@/features/team-life/reach";
import { useSay } from "@/lib/ui/tone";
import { plural } from "./format";
import { remindBlockedLabel, remindError, type ReminderQuota } from "./remind";

export interface RemindClient {
  remind: (pollId: string, body: PollRemindDto) => Promise<PollRemindResultDto>;
}

/**
 * Bouton de relance d'un sondage ; il ouvre le panneau commun. Désactivé (avec la raison en libellé) tant que le délai
 * de 12 h n'est pas écoulé ou que la limite est atteinte ; les erreurs 409 s'affichent dans le panneau.
 */
export function RemindButton({ client, pollId, quota, timezone, count, label, categories, people, variant = "primary", reasonBelow = false, now, announce, onReminded, describeError }: { client: RemindClient; pollId: string; quota: ReminderQuota; timezone: string; count: number; label: string; categories?: readonly (string | null)[]; /** Seulement ces personnes, nommées dans le panneau ; absent : toutes celles sans réponse. */ people?: readonly { licencieId: string; firstName: string }[]; variant?: "primary" | "secondary"; /** Bouton toujours « Relancer », raison écrite dessous ; noir seulement s'il peut servir. */ reasonBelow?: boolean; now?: Date; /** Le bouton disparaît après l'envoi : son écran montre le message à sa place. */ announce?: (message: string) => void; /** Page chargée dans le navigateur : recharge ses données (sinon la page serveur est rafraîchie). */ onReminded?: () => void; describeError?: (error: unknown, timezone: string) => ReturnType<typeof remindError> }) {
  const router = useRouter();
  const say = useSay();
  const [open, setOpen] = useState(false);
  // Après un 409 REMIND_TOO_SOON, la date du back prime sur celle de la page.
  const [nextAllowedAt, setNextAllowedAt] = useState<string | null>(quota.nextAllowedAt);
  const [used, setUsed] = useState(quota.used);
  const [toast, setToast] = useState<string | null>(null);

  const current: ReminderQuota = { ...quota, used: Math.max(used, quota.used), nextAllowedAt: later(nextAllowedAt, quota.nextAllowedAt) };
  const blocked = remindBlockedLabel(current, now ?? new Date(), timezone);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  async function submit(message?: string) {
    const body: PollRemindDto = { ...(categories?.length ? { categories: [...categories] } : {}), ...(people?.length ? { licencieIds: people.map((p) => p.licencieId) } : {}), ...(message ? { message } : {}) };
    const result = await client.remind(pollId, body);
    setUsed(result.reminders.used);
    setNextAllowedAt(result.reminders.nextAllowedAt);
    (announce ?? setToast)(`${plural(result.reminded, "personne relancée", "personnes relancées")}`);
    if (onReminded) onReminded();
    else router.refresh();
  }

  return (
    <div className="flex flex-col items-start gap-1.5">
      <Button variant={reasonBelow && blocked ? "secondary" : variant} icon={reasonBelow ? undefined : <Bell />} disabled={Boolean(blocked) || count === 0} onClick={() => setOpen(true)}>
        {(reasonBelow ? null : blocked) ?? label}
      </Button>
      {reasonBelow && blocked ? <p className="text-sm text-muted">{blocked}</p> : null}
      {toast ? <Toast message={toast} /> : null}

      <RemindSheet
        open={open}
        onClose={() => setOpen(false)}
        title={`Relancer ${plural(count, "personne", "personnes")}`}
        description={people?.length ? joinNames(people.map((p) => p.firstName), 5) : count > 1 ? "Elles n'ont pas encore répondu au sondage" : "Elle n'a pas encore répondu au sondage"}
        quota={current}
        quotaNote={people?.length ? "pour tout le sondage" : undefined}
        where="Le message se lit en haut du sondage, pas dans la notification"
        onSend={submit}
        describeError={(e) => {
          const mapped = describeError ? describeError(e, timezone) : remindError(e, timezone, say);
          if (mapped.nextAllowedAt) setNextAllowedAt(mapped.nextAllowedAt);
          // L'API ne relance ni ceux qui viennent de répondre, ni le coach qui envoie.
          if (people?.length && e instanceof ApiError && e.code === "NOTHING_TO_REMIND") return say("Personne à relancer dans ce choix : ils ont répondu entre-temps, ou c'est toi.", "Personne à relancer dans ce choix : ils ont répondu entre-temps, ou c'est vous.");
          return mapped.message;
        }}
      />
    </div>
  );
}

function later(a: string | null, b: string | null): string | null {
  if (!a || !b) return a ?? b;
  return Date.parse(a) >= Date.parse(b) ? a : b;
}
