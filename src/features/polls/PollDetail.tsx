"use client";

import { useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Bell, Users } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { FilterBar } from "@/components/ui/FilterBar";
import { SectionHeader } from "@/components/ui/PageHeader";
import { CountsRow } from "@/features/team-life/CountsRow";
import { TeamTiles } from "@/features/licencies/TeamTiles";
import { browserApi } from "@/lib/api/browserClient";
import { categoriesParam, type PollResultsDto } from "@/lib/api/polls";
import { PollBars, PollFold } from "./detail-blocks";
import { formatDateTime, plural, untilLabel } from "./format";
import { PollActions, type PollActionsClient } from "./PollActions";
import { RecipientsPanel, type RecipientsClient } from "./RecipientsPanel";
import { RemindButton } from "./RemindButton";
import { ReminderEntries } from "./ReminderHistory";
import { parseCategories, toggleCategory } from "./results";
import { ResultsChart } from "./ResultsChart";
import { ResultsVisibilitySwitch } from "./ResultsVisibilitySwitch";

const NO_CATEGORY = "_none";

export interface PollMeta {
  id: string;
  heading: string;
  scope: "club" | "team";
  closedAt: string | null;
  canReopen: boolean;
}

/**
 * Réponses d'un sondage, vues par le club (plan 38) : mêmes blocs que chez les coachs, plus le filtre par catégorie, la
 * relance d'une sélection et l'export. Le filtre vit dans l'adresse (`?categories=U11,_none`) : la page relit tout.
 */
export function PollDetail({ clubId, clubSlug, poll, results, categories, timezone, answeredInAll, canExport }: { clubId: string; clubSlug: string; poll: PollMeta; results: PollResultsDto; /** Catégories du sondage entier : filtrées, elles ne disparaissent pas du choix. */ categories: readonly { category: string | null; label: string; count: number }[]; timezone: string; /** Réponses du sondage entier, sans le filtre. */ answeredInAll: number; canExport: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const selection = parseCategories(params.get("categories"));
  const client = useMemo<PollActionsClient & RecipientsClient>(
    () => ({
      close: (id) => browserApi.polls.close(clubId, id),
      reopen: (id, closesAt) => browserApi.polls.reopen(clubId, id, closesAt),
      remove: (id) => browserApi.polls.remove(clubId, id),
      exportCsv: (id, only) => browserApi.polls.exportCsv(clubId, id, only),
      remind: (id, body) => browserApi.polls.remind(clubId, id, body),
      recipients: (id, query) => browserApi.polls.recipients(clubId, id, query),
    }),
    [clubId],
  );

  const href = (next: readonly (string | null)[]) => {
    const query = new URLSearchParams(params.toString());
    if (next.length) query.set("categories", categoriesParam(next));
    else query.delete("categories");
    return query.size ? `${pathname}?${query}` : pathname;
  };
  const go = (next: readonly (string | null)[]) => router.push(href(next), { scroll: false });
  const labelOf = (category: string | null) => categories.find((c) => c.category === category)?.label ?? category ?? "Sans catégorie";

  const { totals, reminders } = results;
  const until = untilLabel(results.closesAt, timezone);
  const end = results.open ? `Ouvert ${until.charAt(0).toLowerCase()}${until.slice(1)}` : `Clos le ${formatDateTime(poll.closedAt ?? results.closesAt, timezone)}`;

  return (
    <div className="flex flex-col gap-4 lg:gap-6">
      {categories.length > 1 ? (
        <FilterBar label={selection.length ? selection.map(labelOf).join(", ") : "Toutes les catégories"} resetHref={selection.length ? href([]) : null}>
          {(close) => (
            <CategoryChoice
              categories={categories}
              selection={selection}
              onApply={(next) => {
                close();
                go(next);
              }}
            />
          )}
        </FilterBar>
      ) : null}

      <div className="grid min-w-0 gap-4 lg:grid-cols-2 lg:items-start lg:gap-6">
        <div className="flex min-w-0 flex-col gap-4">
          <section aria-label="Réponses reçues" className="surface-card flex flex-col gap-[18px] p-5">
            <CountsRow
              items={[
                { value: totals.answered, label: totals.answered > 1 ? "réponses" : "réponse" },
                { value: totals.noResponse, label: "sans réponse" },
                { value: totals.unreachableNoResponse, label: "sans compte" },
              ]}
            />
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-border pt-4">
              <div className="text-reflow min-w-0 flex-1 basis-40">
                <p className="text-base font-semibold tracking-[-0.02em] text-foreground">{end}</p>
                {results.nextAutoReminderAt ? <p className="text-sm text-muted">Relance automatique le {formatDateTime(results.nextAutoReminderAt, timezone)}</p> : null}
              </div>
              {results.open && totals.noResponse > 0 ? <RemindButton client={client} pollId={poll.id} quota={reminders} timezone={timezone} count={totals.noResponse} label="Relancer" reasonBelow categories={selection} /> : null}
            </div>
          </section>

          <section aria-labelledby="poll-bars" className="surface-card flex flex-col gap-4 p-5">
            <SectionHeader id="poll-bars" title="Résultats" description={results.answerType === "multiple" ? "Part des personnes qui ont répondu. Plusieurs choix possibles" : undefined} />
            {results.answerType === "text" ? <p className="text-[15px] text-muted">Réponses libres : elles se lisent dans « Qui a répondu quoi ».</p> : <PollBars options={results.options} answered={totals.answered} />}
            <div className="border-t border-border pt-2">
              <ResultsVisibilitySwitch value={results.resultsVisibility} save={(next) => browserApi.polls.setResultsVisibility(clubId, poll.id, next)} onSaved={() => router.refresh()} />
            </div>
          </section>

        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <div className="surface-card divide-y divide-border px-5">
          <PollFold icon={<Users />} title="Qui a répondu quoi" detail={`${plural(totals.answered, "réponse")}, ${totals.noResponse} sans réponse`}>
            <RecipientsPanel client={client} pollId={poll.id} results={results} timezone={timezone} open={results.open} />
          </PollFold>
          <PollFold icon={<Bell />} title="Relances" detail={reminders.used ? `${reminders.used} sur ${reminders.max} envoyée${reminders.used > 1 ? "s" : ""}` : "Aucune pour l'instant"}>
            <ReminderEntries reminders={reminders} nextAutoAt={results.nextAutoReminderAt} timezone={timezone} />
          </PollFold>
        </div>
          <PollActions client={client} clubSlug={clubSlug} poll={poll} closesAt={results.closesAt} open={results.open} answered={answeredInAll} canExport={canExport} timezone={timezone} selection={selection} />
        </div>
      </div>

      {results.byCategory.length > 0 ? <ResultsChart results={results} selection={selection} onToggleCategory={(category) => go(toggleCategory(selection, category))} onClearSelection={() => go([])} /> : null}
    </div>
  );
}

/** Le choix attend « Voir les réponses » : chaque application relit toute la page. */
function CategoryChoice({ categories, selection, onApply }: { categories: readonly { category: string | null; label: string; count: number }[]; selection: readonly (string | null)[]; onApply: (next: readonly (string | null)[]) => void }) {
  const [chosen, setChosen] = useState(selection);
  return (
    <div className="flex flex-col gap-5">
      <TeamTiles legend="Catégories" teams={categories.map((c) => ({ id: c.category ?? NO_CATEGORY, label: c.label, hint: plural(c.count, "personne") }))} selected={chosen.map((c) => c ?? NO_CATEGORY)} onToggle={(id) => setChosen((previous) => toggleCategory(previous, id === NO_CATEGORY ? null : id))} />
      <Button variant="primary" size="lg" onClick={() => onApply(chosen)}>
        Voir les réponses
      </Button>
    </div>
  );
}
