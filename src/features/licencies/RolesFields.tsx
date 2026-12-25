"use client";

import { cn } from "@/components/ui/cn";
import { Checkbox } from "@/components/ui/Field";
import type { TeamDto } from "@/lib/api/clubs";
import { teamDisplayName } from "@/features/team-life/labels";
import { isCoachWithoutTeam, type PublicRoles } from "./public-roles";

/** Coach (avec ses équipes), Coordinateur, Admin : mêmes champs dans la liste, la fiche et « Ajouter une personne ». */
export function RolesFields({ value, onChange, teams }: { value: PublicRoles; onChange: (next: PublicRoles) => void; teams: TeamDto[] }) {
  const missingTeam = isCoachWithoutTeam(value, teams);
  const sorted = [...teams].sort((a, b) => a.name.localeCompare(b.name, "fr", { numeric: true }));
  const toggleTeam = (id: string, on: boolean) => onChange({ ...value, coachedTeamIds: on ? [...value.coachedTeamIds, id] : value.coachedTeamIds.filter((t) => t !== id) });
  return (
    <div className="flex flex-col">
      <Checkbox
        label="Coach"
        description="Gère les convocations, les entraînements, les sondages et les dérogations de ses équipes"
        checked={value.publicCoach}
        onChange={(e) => onChange({ ...value, publicCoach: e.target.checked })}
      />
      {value.publicCoach ? (
        <fieldset className={cn("mb-2 ml-8 rounded-[var(--radius-md)] border px-3 py-2", missingTeam ? "border-warning" : "border-border")}>
          <legend className="px-1 text-[13px] font-medium text-foreground">Équipes coachées</legend>
          {missingTeam ? (
            <p role="status" className="text-[13px] text-warning">
              {teams.length ? "Cochez au moins une équipe : sans équipe, un coach ne peut rien gérer." : "Le club n'a pas encore d'équipe : créez-en une dans Réglages, onglet Équipes."}
            </p>
          ) : null}
          <div className="grid grid-cols-2 gap-x-4">
            {sorted.map((t) => (
              <Checkbox key={t.id} label={teamDisplayName(t)} checked={value.coachedTeamIds.includes(t.id)} onChange={(e) => toggleTeam(t.id, e.target.checked)} />
            ))}
          </div>
        </fieldset>
      ) : null}
      <Checkbox label="Coordinateur" description="Reçoit et traite les demandes de dérogation de tout le club" checked={value.publicCoordinator} onChange={(e) => onChange({ ...value, publicCoordinator: e.target.checked })} />
      <Checkbox label="Admin" description="Tous les droits sur les équipes, les tables et les dérogations du club" checked={value.publicAdmin} onChange={(e) => onChange({ ...value, publicAdmin: e.target.checked })} />
    </div>
  );
}
