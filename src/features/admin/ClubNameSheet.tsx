"use client";

import { useState } from "react";
import { Field, Input, Select } from "@/components/ui/Field";
import { FormSheet } from "@/components/ui/FormSheet";
import { browserApi } from "@/lib/api/browserClient";
import { changedFields } from "@/lib/changed-fields";
import { timezoneCity, timezoneGroups } from "./timezones";

export interface ClubIdentity {
  name: string;
  shortName: string | null;
  timezone: string;
}

/** Nom, nom court et fuseau horaire du club. */
export function ClubNameSheet({ clubId, club, onClose, onSaved }: { clubId: string; club: ClubIdentity; onClose: () => void; onSaved: (club: ClubIdentity) => void }) {
  const [start] = useState<ClubIdentity>(() => ({ name: club.name, shortName: club.shortName, timezone: club.timezone }));
  const [name, setName] = useState(club.name);
  const [shortName, setShortName] = useState(club.shortName ?? "");
  const [timezone, setTimezone] = useState(club.timezone);
  const value: ClubIdentity = { name: name.trim(), shortName: shortName.trim() || null, timezone };
  const changes = changedFields(start, value);
  return (
    <FormSheet
      title="Nom et fuseau horaire"
      dirty={Object.keys(changes).length > 0}
      problem={() => (value.name ? null : "Le nom du club est requis.")}
      onSave={async () => {
        await browserApi.clubs.update(clubId, changes);
        onSaved(value);
      }}
      onClose={onClose}
    >
      <Field label="Nom du club" required>
        {(props) => <Input {...props} type="text" autoComplete="organization" value={name} onChange={(e) => setName(e.target.value)} />}
      </Field>
      <Field label="Nom court" optional hint="Affiché dans les listes, sur les matchs et sur la feuille de réservation">
        {(props) => <Input {...props} type="text" value={shortName} onChange={(e) => setShortName(e.target.value)} />}
      </Field>
      <Field label="Fuseau horaire" hint="L'heure des matchs, des entraînements et des rappels">
        {(props) => (
          <Select {...props} value={timezone} onChange={(e) => setTimezone(e.target.value)}>
            {timezoneGroups(club.timezone).map((group) => (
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
    </FormSheet>
  );
}
