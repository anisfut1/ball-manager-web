import type { PollResultsDto } from "@/lib/api/polls";
import { SectionHeader } from "@/components/ui/PageHeader";
import { formatDateTime, plural } from "./format";

type Entry = NonNullable<PollResultsDto["reminders"]["history"]>[number];

/** « 8 janv., 18:02 · Rida », « … · automatique », ou la date seule si l'auteur n'a pas de prénom. */
export function entryTitle(entry: Entry, timezone: string): string {
  const when = formatDateTime(entry.at, timezone);
  if (entry.automatic) return `${when} · automatique`;
  return entry.by?.firstName ? `${when} · ${entry.by.firstName}` : when;
}

export function ReminderHistory({ reminders, autoRemind, open, timezone }: { reminders: PollResultsDto["reminders"]; autoRemind: boolean; open: boolean; timezone: string }) {
  const history = [...(reminders.history ?? [])].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  // Une relance automatique est prévue tant que le sondage est ouvert et que le quota n'est pas atteint.
  const planned = autoRemind && open && reminders.used < reminders.max;
  return (
    <section className="surface-card flex flex-col gap-4 p-4 sm:p-6" aria-label="Historique des relances">
      <SectionHeader title="Historique des relances" />
      {history.length === 0 && !planned ? <p className="type-meta">Aucune relance pour l&apos;instant.</p> : null}
      <ul className="flex flex-col divide-y divide-border">
        {planned ? (
          <li className="py-3 text-sm text-muted">48 h avant la clôture · automatique</li>
        ) : null}
        {history.map((entry) => (
          <li key={entry.id} className="flex flex-col gap-0.5 py-3 first:pt-0 last:pb-0">
            <p className="text-sm font-medium text-foreground">{entryTitle(entry, timezone)}</p>
            <p className="type-meta">
              {plural(entry.count, "licencié relancé", "licenciés relancés")}, {entry.answeredSince} {entry.answeredSince > 1 ? "ont" : "a"} répondu depuis
            </p>
            {entry.message ? <p className="text-sm text-foreground">«&nbsp;{entry.message}&nbsp;»</p> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
