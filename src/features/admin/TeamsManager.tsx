"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Archive, ChevronRight, Plus, Shirt } from "lucide-react";
import { StatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { SectionHeader } from "@/components/ui/PageHeader";
import { EmptyState } from "@/components/ui/States";
import { Toast } from "@/components/ui/Toast";
import type { TeamDto } from "@/lib/api/clubs";
import { Fold } from "./Fold";
import { classificationLabel, sortTeams } from "./teams";
import { TeamSheet } from "./TeamSheet";

function TeamRow({ team, onOpen }: { team: TeamDto; onOpen: () => void }) {
  const classification = classificationLabel(team);
  return (
    <li>
      <button type="button" onClick={onOpen} className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface sm:px-5">
        <Shirt aria-hidden className="size-4 shrink-0 text-accent-text" />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-sm font-medium text-foreground">{team.name}</span>
          <span className="type-meta">{classification ?? "La FFBB ne peut pas la reconnaître sans catégorie"}</span>
        </span>
        {classification ? null : (
          <StatusBadge tone="warning" size="sm" icon={<AlertTriangle />}>
            À compléter
          </StatusBadge>
        )}
        <StatusBadge tone={team.active ? "success" : "neutral"} size="sm">
          {team.active ? "Active" : "Inactive"}
        </StatusBadge>
        <ChevronRight aria-hidden className="size-4 shrink-0 text-subtle" />
      </button>
    </li>
  );
}

/**
 * Équipes du club. Elles arrivent de la FFBB ; on peut aussi en créer avant
 * leur engagement : la synchro les retrouve ensuite par catégorie, sexe et
 * numéro, jamais par le nom (docs/TEAMS.md du back).
 */
export function TeamsManager({ clubId, teams, deletableIds }: { clubId: string; teams: TeamDto[]; deletableIds: string[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<TeamDto | "new" | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const sorted = sortTeams(teams);
  const active = sorted.filter((team) => team.active);
  const disabled = sorted.filter((team) => !team.active);
  const rows = (list: TeamDto[]) => list.map((team) => <TeamRow key={team.id} team={team} onOpen={() => setEditing(team)} />);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <div className="flex flex-col gap-4">
      {toast ? <Toast message={toast} /> : null}
      <SectionHeader
        title={`Équipes (${teams.length})`}
        description="Ouvrez une équipe pour la renommer, la reclasser ou la désactiver"
        action={
          <Button variant="primary" icon={<Plus />} onClick={() => setEditing("new")}>
            Nouvelle équipe
          </Button>
        }
      />
      {active.length > 0 ? (
        <ul className="surface-card divide-y divide-border overflow-hidden">{rows(active)}</ul>
      ) : (
        <EmptyState icon={<Shirt />} title={disabled.length > 0 ? "Aucune équipe active" : "Aucune équipe enregistrée pour l'instant"} compact />
      )}
      {disabled.length > 0 ? (
        <Fold icon={<Archive className="text-subtle" />} title="Équipes désactivées" count={disabled.length}>
          <ul className="divide-y divide-border">{rows(disabled)}</ul>
        </Fold>
      ) : null}
      {editing ? (
        <TeamSheet
          key={editing === "new" ? "new" : editing.id}
          clubId={clubId}
          team={editing === "new" ? null : editing}
          deletable={editing !== "new" && deletableIds.includes(editing.id)}
          onClose={() => setEditing(null)}
          onSaved={(message) => {
            setEditing(null);
            setToast(message);
            router.refresh();
          }}
        />
      ) : null}
    </div>
  );
}
