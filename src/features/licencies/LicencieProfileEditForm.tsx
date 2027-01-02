"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { browserApi } from "@/lib/api/browserClient";
import { ApiError } from "@/lib/api/client";
import { changedFields } from "@/lib/changed-fields";
import type { LicencieDto } from "@/lib/api/licencies";
import { Button } from "@/components/ui/Button";
import { Checkbox, Field, FormMessage, Input } from "@/components/ui/Field";
import { PhotoUploader } from "./PhotoUploader";

/**
 * Coordonnées d'une personne (demande du club). Deux jeux de champs, décidés CÔTÉ SERVEUR : `admin` a l'identité complète,
 * `self` seulement le contact et la photo ; l'API rejette de toute façon (400) un champ interdit. L'équipe n'est pas ici :
 * « Équipes et rôles » est seul à la changer, sinon un vieux formulaire remettrait l'ancienne.
 */
export function LicencieProfileEditForm({
  clubId,
  licencie,
  mode,
  onDirty,
  onSaved,
  onCancel,
}: {
  clubId: string;
  licencie: LicencieDto;
  mode: "admin" | "self";
  /** Une saisie attend d'être enregistrée. */
  onDirty: (dirty: boolean) => void;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [status, setStatus] = useState<string | null>(null);
  const [firstName, setFirstName] = useState(licencie.firstName);
  const [lastName, setLastName] = useState(licencie.lastName);
  const [licenseNumber, setLicenseNumber] = useState(licencie.licenseNumber ?? "");
  const [birthDate, setBirthDate] = useState(licencie.birthDate ?? "");
  const [active, setActive] = useState(licencie.active);
  const [photoUrl, setPhotoUrl] = useState(licencie.photoUrl ?? "");
  const [email, setEmail] = useState(licencie.email ?? "");
  const [phone, setPhone] = useState(licencie.phone ?? "");

  // Jamais `photoUrl` : l'URL reçue est signée et temporaire ; la photo ne change que par `PhotoUploader` (POST/DELETE …/photo).
  const fields = (f: { firstName: string; lastName: string; licenseNumber: string; birthDate: string; active: boolean; email: string; phone: string }) => ({
    email: f.email.trim() || null,
    phone: f.phone.trim() || null,
    ...(mode === "admin" ? { firstName: f.firstName, lastName: f.lastName, licenseNumber: f.licenseNumber.trim() || null, birthDate: f.birthDate || null, active: f.active } : {}),
  });
  const [start] = useState(() => fields({ firstName, lastName, licenseNumber, birthDate, active, email, phone }));
  const changes = changedFields(start, fields({ firstName, lastName, licenseNumber, birthDate, active, email, phone }));
  const dirty = Object.keys(changes).length > 0;
  useEffect(() => onDirty(dirty), [dirty, onDirty]);

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!dirty) return;
    setStatus(null);

    startTransition(async () => {
      try {
        await browserApi.licencies.updateProfile(clubId, licencie.id, changes);
        router.refresh();
        onSaved();
      } catch (error) {
        setStatus(error instanceof ApiError ? error.message : "Mise à jour impossible. Votre saisie est gardée.");
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="flex min-h-full flex-col gap-5">
      {mode === "admin" ? (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Prénom" required>
              {(props) => <Input {...props} value={firstName} onChange={(e) => setFirstName(e.target.value)} autoComplete="off" />}
            </Field>
            <Field label="Nom" required>
              {(props) => <Input {...props} value={lastName} onChange={(e) => setLastName(e.target.value)} autoComplete="off" />}
            </Field>
            <Field label="Numéro de licence" optional>
              {(props) => <Input {...props} value={licenseNumber} onChange={(e) => setLicenseNumber(e.target.value)} />}
            </Field>
            <Field label="Date de naissance" optional>
              {(props) => <Input {...props} type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} />}
            </Field>
            <div className="flex items-end">
              <Checkbox label="Licencié·e actif·ve" checked={active} onChange={(e) => setActive(e.target.checked)} />
            </div>
          </div>
          <hr className="border-border" />
        </>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <PhotoUploader clubId={clubId} licencieId={licencie.id} name={`${licencie.firstName} ${licencie.lastName}`} photoUrl={photoUrl || null} onChange={(url) => {
          setPhotoUrl(url ?? "");
          router.refresh();
        }} />
        <Field label="Email" optional>
          {(props) => <Input {...props} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />}
        </Field>
        <Field label="Téléphone" optional>
          {(props) => <Input {...props} type="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />}
        </Field>
      </div>

      {status ? <FormMessage tone="danger">{status}</FormMessage> : null}
      {/* Toujours sous le pouce, même au milieu d'un long formulaire. */}
      <div className="sticky -bottom-4 mt-auto flex flex-col gap-2 bg-surface pb-4 pt-3">
        <Button type="submit" variant="primary" size="lg" loading={isPending} disabled={!dirty}>
          {isPending ? "Enregistrement…" : "Enregistrer"}
        </Button>
        <Button size="lg" disabled={isPending} onClick={onCancel}>
          Annuler
        </Button>
      </div>
    </form>
  );
}
