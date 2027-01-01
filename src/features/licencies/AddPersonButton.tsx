"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/Dialog";
import { Field, Input, Select } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { Sheet } from "@/components/ui/Sheet";
import { Toast } from "@/components/ui/Toast";
import { browserApi } from "@/lib/api/browserClient";
import { ApiError } from "@/lib/api/client";
import type { TeamDto } from "@/lib/api/clubs";

import { teamDisplayName } from "@/features/team-life/labels";
import { isCoachWithoutTeam, rolesOf } from "./public-roles";
import { RolesFields } from "./RolesFields";
import { adminConfirmation } from "./RolesSheet";

const NO_TEAM = "";

/**
 * Ajout MANUEL d'une personne (club_admin) — retour du club, 2026-10-01 :
 * « j'ai des coachs qui ne sont pas licenciés dans ce club, donc dans joueurs
 * faut pouvoir en ajouter un manuellement ». Aucune donnée FFBB ; les rôles
 * de l'espace public (Coach, Coordinateur, Admin) se posent dès la création.
 */
export function AddPersonButton({ clubId, teams }: { clubId: string; teams: TeamDto[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ firstName: "", lastName: "", email: "", phone: "", teamId: NO_TEAM, publicCoach: true, publicCoordinator: false, publicAdmin: false, coachedTeamIds: [] as string[] });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [confirm, confirmDialog] = useConfirm();
  const [toast, setToast] = useState<string | null>(null);

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((f) => ({ ...f, [key]: value }));

  async function submit(event?: FormEvent) {
    event?.preventDefault();
    if (!ready) return;
    if (form.publicAdmin) {
      setConfirming(true);
      const ok = await confirm(adminConfirmation(`${form.firstName.trim()} ${form.lastName.trim()}`));
      setConfirming(false);
      if (!ok) return;
    }
    setSaving(true);
    setError(null);
    try {
      const created = await browserApi.licencies.create(clubId, {
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim() || null,
        phone: form.phone.trim() || null,
        teamId: form.teamId || null,
        publicCoach: form.publicCoach,
        publicCoordinator: form.publicCoordinator,
        publicAdmin: form.publicAdmin,
        coachedTeamIds: form.publicCoach ? form.coachedTeamIds : [],
      });
      setOpen(false);
      setForm({ firstName: "", lastName: "", email: "", phone: "", teamId: NO_TEAM, publicCoach: true, publicCoordinator: false, publicAdmin: false, coachedTeamIds: [] });
      setToast(`${created.firstName} ${created.lastName} ajouté·e`);
      setTimeout(() => setToast(null), 4000);
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Ajout impossible pour le moment.");
    } finally {
      setSaving(false);
    }
  }

  const ready = Boolean(form.firstName.trim() && form.lastName.trim()) && !isCoachWithoutTeam(form, teams);

  return (
    <>
      {toast ? <Toast message={toast} /> : null}
      <Button variant="primary" className="max-md:size-[50px] max-md:p-0 md:ml-auto" icon={<Plus />} onClick={() => setOpen(true)}>
        <span className="max-md:sr-only">Ajouter une personne</span>
      </Button>
      <Sheet
        open={open}
        onClose={() => (confirming ? undefined : setOpen(false))}
        title="Ajouter une personne"
        description="Pour quelqu'un qui n'est pas licencié dans ce club (un coach par exemple). Elle apparaît dans la liste des joueurs et peut créer son compte."
        footer={
          <div className="flex flex-col gap-2">
            <Button variant="primary" size="lg" loading={saving} disabled={!ready} onClick={() => submit()}>
              Ajouter
            </Button>
            <Button size="lg" disabled={saving} onClick={() => setOpen(false)}>
              Annuler
            </Button>
          </div>
        }
      >
        <form onSubmit={submit} className="flex flex-col gap-4">
          {error ? (
            <Notice tone="danger" live>
              {error}
            </Notice>
          ) : null}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Prénom" required>
              {(props) => <Input {...props} value={form.firstName} onChange={(e) => set("firstName", e.target.value)} autoComplete="off" autoFocus />}
            </Field>
            <Field label="Nom" required>
              {(props) => <Input {...props} value={form.lastName} onChange={(e) => set("lastName", e.target.value)} autoComplete="off" />}
            </Field>
          </div>
          <Field label="Email" optional hint="Avec cette adresse, l'accès à son espace est immédiat">
            {(props) => <Input {...props} type="email" inputMode="email" value={form.email} onChange={(e) => set("email", e.target.value)} autoComplete="off" placeholder="prenom.nom@exemple.fr" />}
          </Field>
          <Field label="Téléphone" optional>
            {(props) => <Input {...props} type="tel" inputMode="tel" value={form.phone} onChange={(e) => set("phone", e.target.value)} autoComplete="off" />}
          </Field>
          <Field label="Équipe où cette personne joue" optional>
            {(props) => (
              <Select {...props} value={form.teamId} onChange={(e) => set("teamId", e.target.value)}>
                <option value={NO_TEAM}>Sans équipe</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {teamDisplayName(t)}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <fieldset className="flex flex-col">
            <legend className="mb-1 text-[13px] font-medium text-foreground">Rôles dans l&apos;espace public et l&apos;app</legend>
            <RolesFields value={rolesOf(form)} onChange={(roles) => setForm((f) => ({ ...f, ...roles }))} teams={teams} />
          </fieldset>
        </form>
      </Sheet>
      {confirmDialog}
    </>
  );
}
