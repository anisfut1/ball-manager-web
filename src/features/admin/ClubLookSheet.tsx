"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { ImageUp } from "lucide-react";
import { browserApi } from "@/lib/api/browserClient";
import { Button } from "@/components/ui/Button";
import { Field, FormMessage, Input } from "@/components/ui/Field";
import { FormSheet } from "@/components/ui/FormSheet";
import { ClubLogo } from "@/components/ui/Logo";
import { changedFields } from "@/lib/changed-fields";
import { FALLBACK_ACCENT } from "@/lib/ui/accent";

const HEX = /^#[0-9a-fA-F]{6}$/;
/** Côté max du logo importé : assez pour un écran Retina (80 px affichés au plus), assez petit pour rester léger. */
const LOGO_MAX_SIDE = 256;

/**
 * Redimensionne une image choisie localement (jamais envoyée brute) et la
 * renvoie en data URL PNG — `logoUrl` accepte toute URL valide côté API
 * (PATCH /v1/clubs/:clubId) et il n'existe pas de stockage de fichiers pour
 * les logos : une image de 256 px reste de l'ordre de quelques dizaines de Ko.
 */
async function fileToLogoDataUrl(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, LOGO_MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas indisponible");
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/png");
}

export interface ClubLook {
  logoUrl: string | null;
  accentColor: string | null;
}

/** Logo (adresse https ou fichier importé) et couleur du club. */
export function ClubLookSheet({ clubId, clubName, look, onClose, onSaved }: { clubId: string; clubName: string; look: ClubLook; onClose: () => void; onSaved: (look: ClubLook) => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [start] = useState<ClubLook>(() => ({ logoUrl: look.logoUrl, accentColor: look.accentColor }));
  const [logo, setLogo] = useState(look.logoUrl ?? "");
  const [accent, setAccent] = useState(look.accentColor ?? "");
  const [fileError, setFileError] = useState<string | null>(null);

  const isDataUrl = logo.startsWith("data:");
  const logoValid = logo === "" || isDataUrl || /^https:\/\//i.test(logo);
  const accentValid = accent === "" || HEX.test(accent);
  // Même couleur écrite autrement : rien n'a changé.
  const sameAccent = accent.toUpperCase() === (start.accentColor ?? "").toUpperCase();
  const value: ClubLook = { logoUrl: logo.trim() || null, accentColor: sameAccent ? start.accentColor : accent ? accent.toUpperCase() : null };
  const changes = changedFields(start, value);

  async function onFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setFileError("Choisissez une image (PNG, JPG, SVG, WebP).");
      return;
    }
    try {
      setLogo(await fileToLogoDataUrl(file));
      setFileError(null);
    } catch {
      setFileError("Cette image n'a pas pu être lue.");
    }
  }

  return (
    <FormSheet
      title="Logo et couleur"
      dirty={Object.keys(changes).length > 0}
      problem={() => (!logoValid ? "L'adresse du logo doit commencer par https://." : accentValid ? null : "La couleur est à corriger.")}
      onSave={async () => {
        await browserApi.clubs.update(clubId, changes);
        onSaved(value);
      }}
      onClose={onClose}
    >
      <div className="flex items-center gap-4">
        <ClubLogo name={clubName} src={logoValid ? logo || null : null} size="xl" />
        <div className="flex flex-wrap gap-2">
          <input ref={fileRef} type="file" accept="image/*" className="sr-only" tabIndex={-1} onChange={(event) => void onFile(event)} aria-hidden />
          <Button icon={<ImageUp />} onClick={() => fileRef.current?.click()}>
            Importer une image
          </Button>
          {logo ? (
            <Button variant="danger-ghost" onClick={() => setLogo("")}>
              Retirer le logo
            </Button>
          ) : null}
        </div>
      </div>
      {fileError ? <FormMessage tone="danger">{fileError}</FormMessage> : null}
      <Field label="Adresse du logo" optional hint="À la place d'un fichier" error={logoValid ? undefined : "L'adresse doit commencer par https://."}>
        {(props) => <Input {...props} type="url" inputMode="url" placeholder="https://…" value={isDataUrl ? "Image importée depuis l'appareil" : logo} readOnly={isDataUrl} onChange={(e) => setLogo(e.target.value)} />}
      </Field>
      <Field label="Couleur du club" optional hint="Elle habille le logo et ce qui attend une réponse. Les boutons restent noirs." error={accentValid ? undefined : "Format attendu, par exemple #1D4ED8."}>
        {(props) => (
          <div className="flex items-center gap-2">
            <input
              type="color"
              aria-label="Choisir la couleur"
              value={HEX.test(accent) ? accent : FALLBACK_ACCENT}
              onChange={(e) => setAccent(e.target.value.toUpperCase())}
              className="h-12 w-14 shrink-0 cursor-pointer rounded-[var(--radius-md)] border border-border-strong bg-surface-raised p-1.5"
            />
            <Input {...props} value={accent} onChange={(e) => setAccent(e.target.value.trim())} placeholder={FALLBACK_ACCENT} className="type-numeric uppercase" />
            {accent ? (
              <Button variant="ghost" onClick={() => setAccent("")}>
                Par défaut
              </Button>
            ) : null}
          </div>
        )}
      </Field>
    </FormSheet>
  );
}
