"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import type { ReminderStatusDto, TeamLifeMatchDto } from "@/lib/api/teamLife";
import { formatDateTime, plural } from "@/features/polls/format";
import { RemindSheet, ShareReminder } from "@/features/reminders/RemindSheet";
import { isAdultTeam } from "@/features/teams/team-groups";
import { matchTitle, shortDateTime } from "./labels";
import { joinNames } from "./reach";
import { blockedLabel, remindFailure } from "./reminders";

/** Texte de relance à partager (WhatsApp…) : prénoms seulement, jamais de coordonnées. */
export function reminderText(kind: "availability" | "convocation", match: Pick<TeamLifeMatchDto, "team" | "opponent" | "startsAt">, firstNames: string[], timezone: string): string {
  const what = kind === "availability" ? "donner vos disponibilités" : "confirmer la convocation";
  return `Rappel : merci de ${what} sur Ball Manager pour ${matchTitle(match)} (${shortDateTime(match.startsAt, timezone)}). En attente : ${firstNames.join(", ")}.`;
}

const WAITING = {
  availability: { count: (n: number) => `${n} sans réponse`, what: (many: boolean) => `${many ? "n'ont" : "n'a"} pas encore donné ${many ? "leurs disponibilités" : "ses disponibilités"}` },
  convocation: { count: (n: number) => `${n} en attente`, what: (many: boolean) => `${many ? "n'ont" : "n'a"} pas encore répondu à la convocation` },
  training: { count: (n: number) => `${n} sans réponse`, what: (many: boolean) => `${many ? "n'ont" : "n'a"} pas encore répondu pour cette séance` },
} as const;

export type RemindKind = keyof typeof WAITING;

/** « 2 familles » ; « 2 joueurs » chez les seniors, qui répondent eux-mêmes. */
export const audience = (team: string, n: number) => (isAdultTeam(team) ? plural(n, "joueur", "joueurs") : plural(n, "famille", "familles"));

/** Titre et phrase du panneau : « Relancer 2 familles », « Jade et Tom n'ont pas encore répondu… ». */
export function remindSubject(kind: RemindKind, team: string, firstNames: string[]) {
  const many = firstNames.length > 1;
  return { title: `Relancer ${audience(team, firstNames.length)}`, description: `${joinNames(firstNames, 5)} ${WAITING[kind].what(many)}` };
}

/**
 * Qui n'a pas répondu, et la relance (match ou séance) : une ligne, un bouton
 * qui ouvre le panneau commun. Quota et historique restent visibles ; bloquée,
 * la raison s'écrit et le message peut encore se copier.
 */
export function RemindBlock({
  kind,
  team,
  text,
  firstNames,
  reminders,
  timezone,
  onRemind,
  primary = false,
  now,
}: {
  kind: RemindKind;
  /** Nom de l'équipe : « familles » ou « joueurs ». */
  team: string;
  /** Texte à copier ou partager. */
  text: string;
  firstNames: string[];
  reminders: ReminderStatusDto;
  timezone: string;
  /** Peut lever : l'erreur est traduite dans le panneau. */
  onRemind: (message?: string) => Promise<void>;
  /** L'action attendue maintenant : bouton noir. */
  primary?: boolean;
  now?: Date;
}) {
  const [open, setOpen] = useState(false);
  // Après un 409 REMIND_TOO_SOON, la date du back prime sur celle de la page.
  const [knownNext, setKnownNext] = useState<string | null>(null);
  if (firstNames.length === 0) return null;

  const next = knownNext && (!reminders.nextAllowedAt || Date.parse(knownNext) > Date.parse(reminders.nextAllowedAt)) ? knownNext : reminders.nextAllowedAt;
  const blocked = blockedLabel({ used: reminders.used, max: reminders.max, nextAllowedAt: next }, now ?? new Date(), timezone);
  const history = [...reminders.history].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  const last = history[0];

  return (
    <div className="flex flex-col gap-3 border-t border-border pt-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className="text-reflow min-w-0 flex-1 basis-48">
          <p className="text-base font-semibold tracking-[-0.02em] text-foreground">{WAITING[kind].count(firstNames.length)}</p>
          <p className="text-sm text-muted">{joinNames(firstNames)}</p>
          {last ? (
            <p className="text-sm text-muted">
              Relance {reminders.used} sur {reminders.max} envoyée le {formatDateTime(last.at, timezone)}
            </p>
          ) : null}
          {blocked ? <p className="text-sm font-medium text-foreground">{blocked}</p> : null}
        </div>
        {blocked ? (
          <ShareReminder text={text} size="md" />
        ) : (
          <Button variant={primary ? "primary" : "secondary"} onClick={() => setOpen(true)}>
            Relancer
          </Button>
        )}
      </div>
      {history.length > 0 ? (
        <details>
          <summary className="flex min-h-11 w-fit cursor-pointer items-center text-sm font-medium text-muted hover:text-foreground">Voir les relances</summary>
          <ul className="flex flex-col divide-y divide-border">
            {history.map((entry) => (
              <li key={entry.id} className="flex flex-col gap-0.5 py-2.5 first:pt-0 last:pb-0">
                <p className="text-sm font-semibold text-foreground">
                  {formatDateTime(entry.at, timezone)}, {entry.automatic ? "automatique" : (entry.by?.firstName ?? "Coach")}
                </p>
                <p className="text-sm text-muted">{plural(entry.count, "personne relancée", "personnes relancées")}</p>
                {entry.message ? <p className="text-sm text-foreground">«&nbsp;{entry.message}&nbsp;»</p> : null}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
      <RemindSheet
        open={open}
        onClose={() => setOpen(false)}
        {...remindSubject(kind, team, firstNames)}
        quota={reminders}
        shareText={text}
        onSend={onRemind}
        describeError={(e) => {
          const failure = remindFailure(e, timezone);
          if (failure.nextAllowedAt) setKnownNext(failure.nextAllowedAt);
          return failure.message;
        }}
      />
    </div>
  );
}

/** « Rappel : merci de répondre pour l'entraînement U13 F du mardi 5 janv… ». */
export function trainingReminderText(team: string, day: string, time: string, firstNames: string[]): string {
  return `Rappel : merci de répondre pour l'entraînement ${team} du ${day} à ${time} sur Ball Manager. En attente : ${firstNames.join(", ")}.`;
}
