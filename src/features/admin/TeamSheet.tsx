"use client";

import { useId, useState, type FormEvent } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/Dialog";
import { Checkbox, Field, Input, Select } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { Sheet } from "@/components/ui/Sheet";
import { browserApi } from "@/lib/api/browserClient";
import { ApiError } from "@/lib/api/client";
import type { TeamDto } from "@/lib/api/clubs";
import { losesFfbbLink } from "./teams";

/** Créer une équipe (`team` nul) ou la modifier. `deletable` : vide et sans championnat, on peut la supprimer. */
export function TeamSheet({ clubId, team, deletable, onClose, onSaved }: { clubId: string; team: TeamDto | null; deletable: boolean; onClose: () => void; onSaved: (message: string) => void }) {
  const formId = useId();
  const [name, setName] = useState(team?.name ?? "");
  const [category, setCategory] = useState(team?.category ?? "");
  const [sexe, setSexe] = useState(team?.sexe ?? "");
  const [numero, setNumero] = useState(team?.numeroEquipe ?? "");
  const [active, setActive] = useState(team?.active ?? true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirm, confirmDialog] = useConfirm();

  const classification = { category: category.trim() || null, sexe: sexe === "M" || sexe === "F" ? sexe : null, numeroEquipe: numero.trim() || null } as const;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) {
      setError("Donnez un nom à l'équipe.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const body = { name: name.trim(), ...classification };
      if (team) await browserApi.clubs.updateTeam(clubId, team.id, { ...body, active });
      else await browserApi.clubs.createTeam(clubId, body);
      onSaved(team ? "Équipe mise à jour." : "Équipe créée.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Enregistrement impossible. Réessayez.");
      setSaving(false);
    }
  }

  async function remove(target: TeamDto) {
    setDeleting(true);
    setError(null);
    const ok = await confirm({
      title: `Supprimer l'équipe ${target.name} ?`,
      description: "Elle n'a ni championnat, ni match, ni joueur, ni entraînement. La suppression est définitive.",
      confirmLabel: "Supprimer",
      destructive: true,
    });
    if (ok) {
      try {
        await browserApi.clubs.deleteTeam(clubId, target.id);
        onSaved("Équipe supprimée.");
        return;
      } catch (err) {
        setError(err instanceof ApiError ? err.message : "Suppression impossible. Réessayez.");
      }
    }
    setDeleting(false);
  }

  return (
    <Sheet
      open
      // Échap pendant la confirmation annule la confirmation, sans fermer le panneau.
      onClose={deleting ? () => undefined : onClose}
      title={team ? team.name : "Nouvelle équipe"}
      description={team ? undefined : "Utile seulement si la FFBB ne l'a pas encore créée"}
      footer={
        <Button type="submit" form={formId} variant="primary" loading={saving} disabled={deleting} className="w-full">
          {team ? "Enregistrer" : "Créer l'équipe"}
        </Button>
      }
    >
      {confirmDialog}
      <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-4">
        <Field label="Nom" required>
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
            À la prochaine synchronisation, une nouvelle équipe pourrait être créée avec ses matchs.
          </Notice>
        ) : null}
        {team ? <Checkbox label="Équipe active" description="Désactivée, elle n'apparaît plus dans les listes du club" checked={active} onChange={(e) => setActive(e.target.checked)} /> : null}
        {team && deletable ? (
          <div className="border-t border-border pt-4">
            <Button variant="danger-ghost" icon={<Trash2 />} loading={deleting} disabled={saving} onClick={() => void remove(team)}>
              Supprimer l&apos;équipe
            </Button>
          </div>
        ) : null}
        {error ? (
          <Notice tone="danger" live>
            {error}
          </Notice>
        ) : null}
      </form>
    </Sheet>
  );
}
