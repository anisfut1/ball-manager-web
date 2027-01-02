"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { RemindSheet, ShareReminder } from "@/features/reminders/RemindSheet";
import type { TrainingOccurrenceDetailDto } from "@/lib/api/teamLife";
import { dayOf, timeOf } from "./labels";
import { waiting } from "./OccurrenceView";
import { remindSubject, trainingReminderText } from "./RemindBlock";
import { blockedLabel, remindFailure } from "./reminders";
import type { TeamLifeClient } from "./team-life-client";

/** Relancer depuis la liste, sans ouvrir la séance : le panneau commun, une fois l'effectif et le quota connus. */
export function TrainingRemindSheet({ occurrenceId, client, timezone, onClose, onReminded }: { occurrenceId: string; client: TeamLifeClient; timezone: string; onClose: () => void; onReminded: () => void }) {
  const [loaded, setLoaded] = useState<{ detail: TrainingOccurrenceDetailDto; blocked: string | null } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    client
      .detail(occurrenceId)
      .then((detail) => !cancelled && setLoaded({ detail, blocked: blockedLabel(detail.reminders, new Date(), timezone) }))
      .catch((err: unknown) => !cancelled && setError(err instanceof Error ? err.message : "À réessayer dans un instant."));
    return () => {
      cancelled = true;
    };
  }, [client, occurrenceId, timezone, attempt]);

  const names = loaded ? waiting(loaded.detail) : [];
  if (loaded && names.length && !loaded.blocked) {
    const t = loaded.detail.training;
    return (
      <RemindSheet
        open
        onClose={onClose}
        {...remindSubject("training", t.team.name, names)}
        quota={loaded.detail.reminders}
        shareText={trainingReminderText(t.team.name, dayOf(t.startsAt, timezone), timeOf(t.startsAt, timezone), names)}
        onSend={async (message) => {
          await client.remindTraining(occurrenceId, message);
          onReminded();
        }}
        describeError={(e) => remindFailure(e, timezone).message}
      />
    );
  }
  const t = loaded?.detail.training;
  return (
    <Sheet open onClose={onClose} title="Relancer" side="bottom">
      {error ? (
        <div role="alert" className="flex flex-col items-start gap-3">
          <p className="text-[15px] text-danger">{error}</p>
          <Button onClick={() => (setError(null), setAttempt((n) => n + 1))}>Réessayer</Button>
        </div>
      ) : !loaded || !t ? (
        <ListSkeleton rows={2} />
      ) : names.length === 0 ? (
        <p className="text-[15px] text-foreground">Tout le monde a répondu.</p>
      ) : (
        <div className="flex flex-col items-start gap-3">
          <p className="text-[15px] text-foreground">{loaded.blocked}. Le message peut encore se copier.</p>
          <ShareReminder text={trainingReminderText(t.team.name, dayOf(t.startsAt, timezone), timeOf(t.startsAt, timezone), names)} />
        </div>
      )}
    </Sheet>
  );
}
