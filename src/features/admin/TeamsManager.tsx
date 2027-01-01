"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Plus, Shirt } from "lucide-react";
import { StatusBadge } from "@/components/ui/Badge";
import { IconButton } from "@/components/ui/Button";
import { ChoiceSegments } from "@/components/ui/ChoiceSegments";
import { RowLine } from "@/components/ui/RowLine";
import { EmptyState } from "@/components/ui/States";
import { Toast } from "@/components/ui/Toast";
import type { TeamDto } from "@/lib/api/clubs";
import { rememberInUrl } from "@/lib/ui/remember-in-url";
import { useSaved } from "@/lib/ui/use-saved";
import { useToast } from "@/lib/ui/use-toast";
import { classificationLabel, sortTeams } from "./teams";
import { TeamSheet } from "./TeamSheet";

/**
 * Équipes du club. Elles arrivent de la FFBB ; on peut aussi en créer avant leur engagement : elle les retrouve ensuite par
 * catégorie, sexe et numéro, jamais par le nom (docs/TEAMS.md du back). `open` : équipe demandée par l'adresse (`?equipe=`).
 */
export function TeamsManager({ clubId, teams: readTeams, deletableIds, open = null }: { clubId: string; teams: TeamDto[]; deletableIds: string[]; open?: string | null }) {
  const router = useRouter();
  const [editing, setEditing] = useState<string | "new" | null>(open);
  const [toast, setToast] = useToast();
  const [teams, setTeams] = useSaved(readTeams);
  const sorted = sortTeams(teams);
  const disabled = sorted.filter((team) => !team.active);
  const view = useSearchParams().get("vue") === "desactivees" && disabled.length > 0 ? "off" : "on";
  const shown = view === "off" ? disabled : sorted.filter((team) => team.active);
  const team = teams.find((t) => t.id === editing) ?? null;

  function close() {
    setEditing(null);
    if (open) rememberInUrl({ equipe: null });
  }

  return (
    <div className="flex flex-col gap-5">
      {toast ? <Toast message={toast} /> : null}
      <div className="flex items-center gap-2">
        {disabled.length > 0 ? (
          <ChoiceSegments
            label="Équipes affichées"
            value={view}
            onChange={(next) => rememberInUrl({ vue: next === "off" ? "desactivees" : null })}
            className="min-w-0 flex-1 md:max-w-[18rem]"
            items={[
              { value: "on", label: "Actives" },
              { value: "off", label: "Désactivées" },
            ]}
          />
        ) : (
          <p className="min-w-0 flex-1 px-1 text-[15px] text-muted md:flex-none">
            {shown.length} équipe{shown.length > 1 ? "s" : ""}
          </p>
        )}
        <IconButton label="Ajouter une équipe" variant="primary" size="lg" onClick={() => setEditing("new")}>
          <Plus />
        </IconButton>
      </div>
      {shown.length > 0 ? (
        <ul className="surface-card divide-y divide-border px-5 sm:px-6">
          {shown.map((t) => {
            const classification = classificationLabel(t);
            return (
              <RowLine
                key={t.id}
                title={t.name}
                detail={classification ?? "La FFBB ne peut pas la reconnaître sans catégorie"}
                aside={
                  classification ? null : (
                    <StatusBadge tone="warning" size="sm">
                      À compléter
                    </StatusBadge>
                  )
                }
                onOpen={() => setEditing(t.id)}
              />
            );
          })}
        </ul>
      ) : (
        <EmptyState icon={<Shirt />} title={disabled.length > 0 ? "Aucune équipe active" : "Aucune équipe pour l'instant"} description="Elles arrivent seules de la FFBB, dès que le club est engagé." compact />
      )}
      {editing === "new" || team ? (
        <TeamSheet
          key={editing}
          clubId={clubId}
          team={editing === "new" ? null : team}
          deletable={team !== null && deletableIds.includes(team.id)}
          onClose={close}
          onSaved={(message, saved) => {
            close();
            if (saved) setTeams(teams.map((t) => (t.id === saved.id ? saved : t)));
            setToast(message);
            router.refresh();
          }}
        />
      ) : null}
    </div>
  );
}
