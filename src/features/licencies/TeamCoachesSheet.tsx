"use client";

import { useState } from "react";
import { Search, X } from "lucide-react";
import { PersonAvatar } from "@/components/ui/Avatar";
import { Button, IconButton } from "@/components/ui/Button";
import { Input } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { useConfirm } from "@/components/ui/Dialog";
import { LEAVE_QUESTION } from "@/lib/ui/leave-question";
import { Sheet } from "@/components/ui/Sheet";
import { browserApi } from "@/lib/api/browserClient";
import { ApiError } from "@/lib/api/client";
import type { TeamDto } from "@/lib/api/clubs";
import type { LicencieDto } from "@/lib/api/licencies";
import { coachedTeamNames, rolesWithTeam, rolesWithoutTeam, type PublicRoles } from "./public-roles";
import { matchesLicencieQuery } from "./licence-number";

const MAX_SUGGESTIONS = 8;
const fullName = (l: LicencieDto) => `${l.firstName} ${l.lastName}`;

/**
 * Coachs d'une équipe : autant que nécessaire, sans distinguer coach et assistant (demande du club, 2026-12-25). Un coach garde ses
 * autres équipes. Rien n'est enregistré avant « Enregistrer ». À monter seulement quand il est ouvert.
 */
export function TeamCoachesSheet({ clubId, team, people, teams, onClose, onSaved }: { clubId: string; team: { id: string; title: string }; people: LicencieDto[]; teams: TeamDto[]; onClose: () => void; onSaved: (licencieId: string, roles: PublicRoles) => void }) {
  const coachesNow = (l: LicencieDto) => l.active && l.publicCoach && l.coachedTeamIds.includes(team.id);
  // Les gestes, pas une photo de la liste : un coach ajouté ailleurs pendant ce temps n'est jamais retiré.
  const [added, setAdded] = useState<string[]>([]);
  const [removed, setRemoved] = useState<string[]>([]);
  const chosen = [...people.filter((l) => coachesNow(l) && !removed.includes(l.id)).map((l) => l.id), ...added.filter((id) => !people.some((l) => l.id === id && coachesNow(l)))];
  const [confirming, setConfirming] = useState(false);
  const [confirm, confirmDialog] = useConfirm();
  const [query, setQuery] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const changed = people.filter((l) => l.active && coachesNow(l) !== chosen.includes(l.id));
  const losing = changed.filter((l) => !chosen.includes(l.id) && !rolesWithoutTeam(l, team.id, teams).publicCoach);
  const coaches = chosen.map((id) => people.find((l) => l.id === id)).filter((l): l is LicencieDto => l !== undefined);
  const matches = people.filter((l) => l.active && !chosen.includes(l.id) && (query.trim() ? matchesLicencieQuery(l, query) : l.publicCoach || changed.includes(l)));

  async function save() {
    setSaving(true);
    setError(null);
    // Une personne après l'autre : ce qui est passé reste enregistré, le panneau garde le reste à refaire.
    for (const person of changed) {
      const roles = chosen.includes(person.id) ? rolesWithTeam(person, team.id) : rolesWithoutTeam(person, team.id, teams);
      try {
        await browserApi.licencies.updateProfile(clubId, person.id, { publicCoach: roles.publicCoach, coachedTeamIds: roles.coachedTeamIds });
        onSaved(person.id, roles);
      } catch (err) {
        setError(`${fullName(person)} : ${err instanceof ApiError ? err.message : "modification impossible. Réessayez dans un instant."}`);
        setSaving(false);
        return;
      }
    }
    onClose();
  }

  async function leave() {
    if (saving || confirming) return;
    if (changed.length > 0) {
      setConfirming(true);
      const ok = await confirm(LEAVE_QUESTION);
      setConfirming(false);
      if (!ok) return;
    }
    onClose();
  }

  return (
    <>
      <Sheet
        open
        onClose={() => void leave()}
        title={`Coachs : ${team.title}`}
        description="Une équipe peut avoir plusieurs coachs. Ils ont tous les mêmes droits et reçoivent les mêmes messages."
        footer={
          <div className="flex flex-col gap-2">
            <Button variant="primary" size="lg" loading={saving} disabled={changed.length === 0} onClick={() => void save()}>
              Enregistrer
            </Button>
            <Button size="lg" onClick={() => void leave()} disabled={saving}>
              Annuler
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-5">
          {error ? (
            <Notice tone="danger" live>
              {error}
            </Notice>
          ) : null}
          <section aria-label="Coachs de l'équipe" className="flex flex-col gap-2">
            {coaches.length === 0 ? <p className="type-meta">Aucun coach pour l&apos;instant.</p> : null}
            <ul className="flex flex-col divide-y divide-border">
              {coaches.map((l) => (
                <PersonLine key={l.id} person={l} others={coachedTeamNames(l, teams.filter((t) => t.id !== team.id))}>
                  <IconButton label={`Retirer ${fullName(l)}`} disabled={saving} onClick={() => {
                      setAdded(added.filter((id) => id !== l.id));
                      if (coachesNow(l)) setRemoved([...removed, l.id]);
                    }}>
                    <X strokeWidth={1.5} />
                  </IconButton>
                </PersonLine>
              ))}
            </ul>
            {losing.length ? (
              <Notice tone="warning" live>
                {losing.map(fullName).join(", ")} {losing.length > 1 ? "n'auront plus aucune équipe : leur rôle de coach sera retiré." : "n'aura plus aucune équipe : son rôle de coach sera retiré."}
              </Notice>
            ) : null}
          </section>
          <section aria-label="Ajouter un coach" className="flex flex-col gap-2">
            <label className="relative block">
              <span className="sr-only">Chercher une personne à ajouter</span>
              <Search aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-subtle" />
              <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Ajouter un coach : chercher un nom" className="pl-10" />
            </label>
            <ul className="flex flex-col divide-y divide-border">
              {matches.slice(0, MAX_SUGGESTIONS).map((l) => (
                <PersonLine key={l.id} person={l} others={l.publicCoach ? coachedTeamNames(l, teams.filter((t) => t.id !== team.id)) : []}>
                  <Button
                    variant="secondary"
                                      disabled={saving}
                    aria-label={`Ajouter ${fullName(l)}`}
                    onClick={() => {
                      setRemoved(removed.filter((id) => id !== l.id));
                      if (!coachesNow(l)) setAdded([...added, l.id]);
                      setQuery("");
                    }}
                  >
                    Ajouter
                  </Button>
                </PersonLine>
              ))}
            </ul>
            {matches.length > MAX_SUGGESTIONS ? <p className="type-meta">{matches.length - MAX_SUGGESTIONS} autres : précisez le nom.</p> : null}
            {query.trim() && matches.length === 0 ? <p className="type-meta">Personne à ajouter avec ce nom. Une personne non licenciée s&apos;ajoute avec « Ajouter une personne ».</p> : null}
          </section>
        </div>
      </Sheet>
      {confirmDialog}
    </>
  );
}

function PersonLine({ person, others, children }: { person: LicencieDto; others: string[]; children: React.ReactNode }) {
  return (
    <li className="flex min-h-14 items-center gap-3 py-2">
      <PersonAvatar name={fullName(person)} src={person.photoUrl} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-foreground">{fullName(person)}</span>
        {others.length ? <span className="type-meta block truncate">Coache aussi {others.join(", ")}</span> : null}
      </span>
      {children}
    </li>
  );
}
