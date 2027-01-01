"use client";

import { Checkbox } from "@/components/ui/Field";
import type { TeamDto } from "@/lib/api/clubs";
import { sortedTeams } from "./roster-groups";
import { TeamTiles } from "./TeamTiles";
import { isCoachWithoutTeam, type PublicRoles } from "./public-roles";

/** Coach (avec ses équipes), Coordinateur, Admin : mêmes champs dans la liste, la fiche et « Ajouter une personne ». */
export function RolesFields({ value, onChange, teams }: { value: PublicRoles; onChange: (next: PublicRoles) => void; teams: TeamDto[] }) {
  const missingTeam = isCoachWithoutTeam(value, teams);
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
        <div className="mb-3 ml-8">
          <TeamTiles
            legend="Équipes coachées"
            warning={missingTeam ? (teams.length ? "Choisissez au moins une équipe : sans équipe, un coach ne peut rien gérer." : "Le club n'a pas encore d'équipe : créez-en une dans Réglages, Équipes.") : null}
            teams={sortedTeams(teams)}
            selected={value.coachedTeamIds}
            onToggle={(id) => toggleTeam(id, !value.coachedTeamIds.includes(id))}
          />
        </div>
      ) : null}
      <Checkbox label="Coordinateur" description="Reçoit et traite les demandes de dérogation de tout le club" checked={value.publicCoordinator} onChange={(e) => onChange({ ...value, publicCoordinator: e.target.checked })} />
      <Checkbox label="Admin" description="Tous les droits sur les équipes, les tables et les dérogations du club" checked={value.publicAdmin} onChange={(e) => onChange({ ...value, publicAdmin: e.target.checked })} />
    </div>
  );
}
