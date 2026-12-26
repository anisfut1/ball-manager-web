"use client";

import { UserPlus } from "lucide-react";
import { cn } from "@/components/ui/cn";
import type { ActionCenterDto } from "@/lib/api/teamLife";
import { todoCount, type LocalAnswers } from "@/features/team-life/action-status";

type Person = ActionCenterDto["people"][number];

/** « Coach », ses équipes, ou les deux pour un coach qui joue. */
export function personRole(person: Pick<Person, "playerTeams" | "coachTeams">): string | null {
  return [person.coachTeams.length ? "Coach" : null, ...person.playerTeams.map((t) => t.name)].filter(Boolean).join(" · ") || null;
}

/**
 * Un onglet par personne suivie sur l'appareil (plan 21) : prénom, rôle ou
 * équipe, et le nombre de choses à faire, visible sans ouvrir l'onglet.
 */
export function PersonTabs({ data, answers, activeId, onSelect, onAdd }: { data: ActionCenterDto; answers: LocalAnswers; activeId: string; onSelect: (person: Person) => void; onAdd?: () => void }) {
  return (
    <nav aria-label="Personnes suivies" className="-mx-4 flex items-end justify-between gap-2 border-b border-border px-4 sm:mx-0 sm:px-0">
      <ul className="scrollbar-none flex min-w-0 gap-1 overflow-x-auto">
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
                className={cn("flex min-h-13 items-center gap-2 rounded-t-[var(--radius-md)] border-b-2 px-3 pb-2.5 pt-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/40", active ? "border-accent text-foreground" : "border-transparent text-muted hover:text-foreground")}
              >
                <span>
                  <span className="block text-[15px] font-medium leading-tight">{person.firstName}</span>
                  {role ? <span className="block text-xs text-muted">{role}</span> : null}
                </span>
                {count ? <span className="type-numeric inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-accent px-1.5 text-[13px] text-accent-ink">{count}</span> : null}
              </button>
            </li>
          );
        })}
      </ul>
      {onAdd ? (
        <button type="button" onClick={onAdd} aria-label="Ajouter un enfant" className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-[var(--radius-md)] px-2 text-[13px] text-muted transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/40 [&_svg]:size-4">
          <UserPlus aria-hidden /> Ajouter
        </button>
      ) : null}
    </nav>
  );
}
