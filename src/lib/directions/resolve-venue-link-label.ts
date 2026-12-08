import { cleanAddress } from "./build-directions-url";

/** Texte du lien : le libellé s'il n'est pas vide, sinon l'adresse nettoyée ; `null` sans adresse. */
export function resolveVenueLinkLabel(label: string | null | undefined, address: string | null | undefined): string | null {
  const cleaned = cleanAddress(address);
  if (!cleaned) return null;
  const trimmed = label?.trim();
  return trimmed ? trimmed : cleaned;
}
