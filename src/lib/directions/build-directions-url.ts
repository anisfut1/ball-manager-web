export type DirectionsApp = "apple" | "google" | "waze";

/** Espaces multiples réduits, trim ; `null` si vide. */
export function cleanAddress(address: string | null | undefined): string | null {
  const cleaned = address?.replace(/\s+/g, " ").trim();
  return cleaned ? cleaned : null;
}

function encode(value: string): string {
  return encodeURIComponent(value).replace(/'/g, "%27");
}

/** URL d'itinéraire vers l'adresse (jamais vers un libellé) ; `null` sans adresse. */
export function buildDirectionsUrl(app: DirectionsApp, address: string | null | undefined): string | null {
  const cleaned = cleanAddress(address);
  if (!cleaned) return null;
  const enc = encode(cleaned);
  switch (app) {
    case "apple":
      return `https://maps.apple.com/?daddr=${enc}`;
    case "google":
      return `https://www.google.com/maps/dir/?api=1&destination=${enc}`;
    case "waze":
      return `https://waze.com/ul?q=${enc}&navigate=yes`;
  }
}
