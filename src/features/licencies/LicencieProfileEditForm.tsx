"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { browserApi } from "@/lib/api/browserClient";
import { ApiError } from "@/lib/api/client";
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
}: {
  clubId: string;
  licencie: LicencieDto;
  mode: "admin" | "self";
  /** Une saisie attend d'être enregistrée. */
  onDirty: (dirty: boolean) => void;
  onSaved: () => void;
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

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setStatus(null);

    startTransition(async () => {
      try {
        // Jamais `photoUrl` : l'URL reçue est signée et temporaire ; la photo ne change que par `PhotoUploader` (POST/DELETE …/photo).
        const contactFields = { email: email.trim() || null, phone: phone.trim() || null };
        const body =
          mode === "admin"
            ? { ...contactFields, firstName, lastName, licenseNumber: licenseNumber.trim() || null, birthDate: birthDate || null, active }
            : contactFields;

        await browserApi.licencies.updateProfile(clubId, licencie.id, body);
        router.refresh();
        onSaved();
      } catch (error) {
        setStatus(error instanceof ApiError ? error.message : "Mise à jour impossible. Votre saisie est gardée.");
      }
    });
  }

  return (
    <form id="coordonnees" onSubmit={handleSubmit} onChange={() => onDirty(true)} className="flex flex-col gap-5">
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
      <Button type="submit" variant="primary" size="lg" loading={isPending}>
        {isPending ? "Enregistrement…" : "Enregistrer"}
      </Button>
    </form>
  );
}
