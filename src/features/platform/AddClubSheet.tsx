"use client";

import { useState } from "react";
import { Field, Input, Select } from "@/components/ui/Field";
import { FormSheet } from "@/components/ui/FormSheet";
import { timezoneCity, timezoneGroups } from "@/features/admin/timezones";
import { browserApi } from "@/lib/api/browserClient";

const PARIS = "Europe/Paris";

/**
 * Nouveau club (`POST /v1/platform/clubs`). L'invitation du premier administrateur est envoyée par ball-manager-back ; si
 * elle ne part pas, le club existe quand même et on le dit.
 */
export function AddClubSheet({ onClose, onAdded }: { onClose: () => void; onAdded: (result: { name: string; slug: string; inviteError: string | null; invited: string | null }) => void }) {
  const [form, setForm] = useState({ name: "", ffbbClubId: "", adminEmail: "", timezone: PARIS, slug: "" });
  const set = (patch: Partial<typeof form>) => setForm((previous) => ({ ...previous, ...patch }));
  const name = form.name.trim();
  const adminEmail = form.adminEmail.trim();
  return (
    <FormSheet
      title="Ajouter un club"
      create
      dirty={Boolean(name || form.ffbbClubId.trim() || adminEmail || form.slug.trim()) || form.timezone !== PARIS}
      submitLabel="Ajouter le club"
      failure="Le club n'a pas pu être ajouté. Réessayez."
      problem={() => (name && form.ffbbClubId.trim() ? null : "Il manque le nom ou le code FFBB.")}
      onSave={async () => {
        const result = await browserApi.platform.createClub({ name, ffbbClubId: form.ffbbClubId.trim(), timezone: form.timezone, slug: form.slug.trim() || undefined, adminEmail: adminEmail || undefined });
        onAdded({ name, slug: result.slug, inviteError: result.adminInviteError ?? null, invited: adminEmail || null });
      }}
      onClose={onClose}
    >
      <Field label="Nom du club" required>
        {(props) => <Input {...props} autoComplete="off" value={form.name} onChange={(e) => set({ name: e.target.value })} />}
      </Field>
      <Field label="Code FFBB" required hint="Comme OCC0034008">
        {(props) => <Input {...props} autoComplete="off" value={form.ffbbClubId} onChange={(e) => set({ ffbbClubId: e.target.value })} />}
      </Field>
      <Field label="Email du premier administrateur" optional hint="Cette personne reçoit un email pour créer son mot de passe, et gère le club">
        {(props) => <Input {...props} type="email" autoComplete="off" value={form.adminEmail} onChange={(e) => set({ adminEmail: e.target.value })} />}
      </Field>
      <Field label="Fuseau horaire">
        {(props) => (
          <Select {...props} value={form.timezone} onChange={(e) => set({ timezone: e.target.value })}>
            {timezoneGroups(PARIS).map((group) => (
              <optgroup key={group.label} label={group.label}>
                {group.zones.map((zone) => (
                  <option key={zone} value={zone}>
                    {group.label === "France" ? timezoneCity(zone) : zone.replaceAll("_", " ")}
                  </option>
                ))}
              </optgroup>
            ))}
          </Select>
        )}
      </Field>
      <Field label="Adresse de sa page" optional hint="Ce qui suit /public/. Vide : faite depuis le nom">
        {(props) => <Input {...props} autoComplete="off" autoCapitalize="none" spellCheck={false} value={form.slug} onChange={(e) => set({ slug: e.target.value })} />}
      </Field>
    </FormSheet>
  );
}
