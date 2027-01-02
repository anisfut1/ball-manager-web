"use client";

import { UserPlus } from "lucide-react";
import { cn } from "@/components/ui/cn";
import type { ActionCenterDto } from "@/lib/api/teamLife";
import { todoCount, type LocalAnswers } from "@/features/team-life/action-status";
import { shortTeam } from "@/lib/ui/display-name";

type Person = ActionCenterDto["people"][number];

/** « Coach », ses équipes, ou les deux pour un coach qui joue. */
export function personRole(person: Pick<Person, "playerTeams" | "coachTeams">): string | null {
  return [person.coachTeams.length ? "Coach" : null, ...person.playerTeams.map((t) => shortTeam(t.name))].filter(Boolean).join(", ") || null;
}

/**
 * Une pastille par personne suivie sur l'appareil (plan 21) : prénom, rôle ou
 * équipe, et le nombre de choses à faire, visible sans ouvrir l'onglet.
 */
export function PersonTabs({ data, answers, activeId, onSelect, onAdd }: { data: ActionCenterDto; answers: LocalAnswers; activeId: string; onSelect: (person: Person) => void; onAdd?: () => void }) {
  return (
    <nav aria-label="Personnes suivies" className="scrollbar-none -mx-4 flex items-center gap-2 overflow-x-auto px-4 py-1 sm:mx-0 sm:px-0">
      <ul className="flex gap-2">
        {data.people.map((person) => {
          const active = person.licencieId === activeId;
          const count = todoCount(data, person.licencieId, answers);
          const role = personRole(person);
          return (
            <li key={person.licencieId} className="shrink-0">
              <button
                type="button"
                aria-current={active ? "page" : undefined}
                aria-label={[person.firstName, role, count ? `${count} à faire` : "rien à faire"].filter(Boolean).join(", ")}
                onClick={() => {
                  if (!active) onSelect(person);
                }}
                className={cn("flex min-h-12 items-center gap-2.5 rounded-full px-4 py-1.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground", active ? "bg-foreground text-white" : "bg-surface-raised text-foreground hover:bg-surface-hover")}
              >
                <span>
                  <span className="block text-[15px] font-semibold leading-tight">{person.firstName}</span>
                  {role ? <span className={cn("block text-xs", active ? "text-white/75" : "text-muted")}>{role}</span> : null}
                </span>
                {count ? <span className="type-numeric inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-accent px-1.5 text-[13px] text-accent-ink">{count}</span> : null}
              </button>
            </li>
          );
        })}
      </ul>
      {onAdd ? (
        <button type="button" onClick={onAdd} className="inline-flex min-h-12 shrink-0 items-center gap-1.5 rounded-full bg-surface-raised px-4 text-sm font-medium text-muted transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-foreground [&_svg]:size-4">
          <UserPlus aria-hidden /> Ajouter un enfant
        </button>
      ) : null}
    </nav>
  );
}
