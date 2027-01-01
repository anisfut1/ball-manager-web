import type { PollResultsDto } from "@/lib/api/polls";
import { SectionHeader } from "@/components/ui/PageHeader";
import { formatDateTime, plural } from "./format";

type Entry = NonNullable<PollResultsDto["reminders"]["history"]>[number];

/** « 8 janv., 18:02, Camille », « …, automatique », ou la date seule si l'auteur n'a pas de prénom. */
export function entryTitle(entry: Entry, timezone: string): string {
  const when = formatDateTime(entry.at, timezone);
  if (entry.automatic) return `${when}, automatique`;
  return entry.by?.firstName ? `${when}, ${entry.by.firstName}` : when;
}

type Props = { reminders: PollResultsDto["reminders"]; /** Heure donnée par l'API ; `null` si aucune relance automatique n'est prévue. */ nextAutoAt: string | null; timezone: string };

export function ReminderHistory(props: Props) {
  return (
    <section className="surface-card flex flex-col gap-4 p-4 sm:p-6" aria-label="Historique des relances">
      <SectionHeader title="Historique des relances" />
      <ReminderEntries {...props} />
    </section>
  );
}

/** Relance prévue, puis celles envoyées, la plus récente d'abord. */
export function ReminderEntries({ reminders, nextAutoAt, timezone }: Props) {
  const history = [...(reminders.history ?? [])].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  if (history.length === 0 && !nextAutoAt) return <p className="type-meta">Aucune relance pour l&apos;instant.</p>;
  return (
    <ul className="flex flex-col divide-y divide-border">
      {nextAutoAt ? <li className="py-3 text-sm text-muted first:pt-0">Prévue le {formatDateTime(nextAutoAt, timezone)}, automatique</li> : null}
      {history.map((entry) => (
        <li key={entry.id} className="flex flex-col gap-0.5 py-3 first:pt-0 last:pb-0">
          <p className="text-[15px] font-semibold text-foreground">{entryTitle(entry, timezone)}</p>
          <p className="text-sm text-muted">
            {plural(entry.count, "licencié relancé", "licenciés relancés")}, {entry.answeredSince} {entry.answeredSince > 1 ? "ont" : "a"} répondu depuis
          </p>
          {entry.message ? <p className="text-reflow text-sm text-foreground">«&nbsp;{entry.message}&nbsp;»</p> : null}
        </li>
      ))}
    </ul>
  );
}
