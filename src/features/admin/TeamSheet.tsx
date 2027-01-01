"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/Dialog";
import { Checkbox, Field, FormMessage, Input, Select } from "@/components/ui/Field";
import { FormSheet } from "@/components/ui/FormSheet";
import { Notice } from "@/components/ui/Notice";
import { browserApi } from "@/lib/api/browserClient";
import { ApiError } from "@/lib/api/client";
import type { TeamDto } from "@/lib/api/clubs";
import { changedFields } from "@/lib/changed-fields";
import { losesFfbbLink } from "./teams";

/** Créer une équipe (`team` nul) ou la modifier. `deletable` : vide et sans championnat, on peut la supprimer. */
export function TeamSheet({ clubId, team, deletable, onClose, onSaved }: { clubId: string; team: TeamDto | null; deletable: boolean; onClose: () => void; onSaved: (message: string, team?: TeamDto) => void }) {
  const [name, setName] = useState(team?.name ?? "");
  const [category, setCategory] = useState(team?.category ?? "");
  const [sexe, setSexe] = useState(team?.sexe ?? "");
  const [numero, setNumero] = useState(team?.numeroEquipe ?? "");
  const [active, setActive] = useState(team?.active ?? true);
  const [deleting, setDeleting] = useState(false);
  /** Question ouverte : le panneau ne se ferme pas, mais le bouton reste actif pour retrouver le focus. */
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirm, confirmDialog] = useConfirm();

  const classification = { category: category.trim() || null, sexe: sexe === "M" || sexe === "F" ? sexe : null, numeroEquipe: numero.trim() || null } as const;
  const value = { name: name.trim(), ...classification, active };
  const [start] = useState(value);
  const changes = changedFields(start, value);

  async function remove(target: TeamDto) {
    setAsking(true);
    setError(null);
    const ok = await confirm({
      title: `Supprimer ${target.name} ?`,
      description: "Elle n'a ni championnat, ni match, ni joueur, ni entraînement. La suppression est définitive.",
      confirmLabel: `Supprimer ${target.name}`,
      destructive: true,
    });
    setAsking(false);
    if (!ok) return;
    setDeleting(true);
    try {
      await browserApi.clubs.deleteTeam(clubId, target.id);
      onSaved(`${target.name} supprimée`);
      return;
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Suppression impossible. Réessayez.");
    }
    setDeleting(false);
  }

  return (
    <FormSheet
      title={team ? team.name : "Ajouter une équipe"}
      description={team ? undefined : "Utile seulement si la FFBB ne l'a pas encore créée"}
      dirty={Object.keys(changes).length > 0}
      create={!team}
      locked={deleting || asking}
      submitLabel={team ? "Enregistrer" : "Ajouter"}
      problem={() => (value.name ? null : "Donnez un nom à l'équipe.")}
      onSave={async () => {
        if (team) await browserApi.clubs.updateTeam(clubId, team.id, changes);
        else await browserApi.clubs.createTeam(clubId, { name: value.name, ...classification });
        onSaved(team ? `${value.name} enregistrée` : `${value.name} ajoutée`, team ? { ...team, ...value } : undefined);
      }}
      onClose={onClose}
    >
      {confirmDialog}
      <Field label="Nom" required hint="Libre : la FFBB reconnaît l'équipe par sa catégorie, son sexe et son numéro">
        {(props) => <Input {...props} placeholder="U11 M 1" value={name} onChange={(e) => setName(e.target.value)} />}
      </Field>
      <Field label="Catégorie" hint="Comme à la FFBB : U11, U15, SE pour les seniors">
        {(props) => <Input {...props} placeholder="U11" value={category} onChange={(e) => setCategory(e.target.value.toUpperCase())} />}
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Sexe">
          {(props) => (
            <Select {...props} value={sexe} onChange={(e) => setSexe(e.target.value)}>
              <option value="">Non précisé</option>
              <option value="F">Féminine</option>
              <option value="M">Masculine</option>
            </Select>
          )}
        </Field>
        <Field label="Numéro d'équipe">{(props) => <Input {...props} inputMode="numeric" placeholder="1" value={numero} onChange={(e) => setNumero(e.target.value)} />}</Field>
      </div>
      {team && losesFfbbLink(team, classification) ? (
        <Notice tone="warning" title="La FFBB ne reconnaîtra plus cette équipe" live>
          À la prochaine mise à jour, une nouvelle équipe pourrait être créée avec ses matchs.
        </Notice>
      ) : null}
      {team ? <Checkbox label="Équipe active" description="Désactivée, elle n'apparaît plus dans les listes du club" checked={active} onChange={(e) => setActive(e.target.checked)} /> : null}
      {team && deletable ? (
        <div className="flex flex-col items-start gap-2 border-t border-border pt-5">
          <Button variant="danger-ghost" loading={deleting} onClick={() => void remove(team)}>
            Supprimer l&apos;équipe
          </Button>
          {error ? <FormMessage tone="danger">{error}</FormMessage> : null}
        </div>
      ) : null}
    </FormSheet>
  );
}
