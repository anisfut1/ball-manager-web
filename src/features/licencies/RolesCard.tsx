"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CalendarCog, Megaphone, ShieldCheck, UserCog } from "lucide-react";
import { StatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardDivider, CardHeader } from "@/components/ui/Card";
import type { TeamDto } from "@/lib/api/clubs";
import { playerTeamNames, type PlayerTeams } from "./player-teams";
import { coachedTeamNames, type PublicRoles } from "./public-roles";
import { RolesSheet } from "./RolesSheet";

/** Rôles en badges : « Coach U13 (F) », ou « Coach sans équipe » à corriger. */
export function RoleBadges({ roles, teams }: { roles: PublicRoles; teams: readonly TeamDto[] }) {
  const coached = coachedTeamNames(roles, teams);
  return (
    <>
      {roles.publicCoach ? (
        coached.length ? (
          <StatusBadge size="sm" tone="info" icon={<Megaphone />}>
            Coach {coached.join(", ")}
          </StatusBadge>
        ) : (
          <StatusBadge size="sm" tone="warning" icon={<AlertTriangle />}>
            Coach sans équipe
          </StatusBadge>
        )
      ) : null}
      {roles.publicCoordinator ? (
        <StatusBadge size="sm" tone="info" icon={<CalendarCog />}>
          Coordinateur
        </StatusBadge>
      ) : null}
      {roles.publicAdmin ? (
        <StatusBadge size="sm" tone="accent" icon={<ShieldCheck />}>
          Admin
        </StatusBadge>
      ) : null}
    </>
  );
}

/** Carte « Équipes et rôles » de la fiche d'une personne (admin du club). */
export function RolesCard({ clubId, licencieId, name, roles, playing, teams }: { clubId: string; licencieId: string; name: string; roles: PublicRoles; playing: PlayerTeams; teams: TeamDto[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const played = playerTeamNames(playing, teams);
  const none = !roles.publicCoach && !roles.publicCoordinator && !roles.publicAdmin;
  return (
    <Card>
      <CardHeader
        icon={<UserCog />}
        title="Équipes et rôles"
        description="Où cette personne joue, et ce qu'elle peut faire dans l'espace public et l'app"
        actions={
          <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
            Modifier
          </Button>
        }
      />
      <CardDivider />
      <p className="mb-2 text-sm text-foreground">{played.length ? `Joue en ${played.join(", ")}` : "Ne joue dans aucune équipe"}</p>
      <div className="flex flex-wrap items-center gap-2">{none ? <p className="type-meta">Aucun rôle : joueur ou parent.</p> : <RoleBadges roles={roles} teams={teams} />}</div>
      {open ? (
        <RolesSheet
          clubId={clubId}
          licencieId={licencieId}
          name={name}
          roles={roles}
          playing={playing}
          teams={teams}
          onClose={() => setOpen(false)}
          onSaved={() => {
            setOpen(false);
            router.refresh();
          }}
        />
      ) : null}
    </Card>
  );
}
