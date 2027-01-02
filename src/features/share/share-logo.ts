import "server-only";
import { publicEnv } from "@/config/env.public";
import { CLUB_MANAGER_API_URL } from "@/lib/api/config";
import { logInfo } from "@/lib/logger";

/** À froid, l'API demande les logos à la FFBB un par un : le second peut manquer, l'image se redessine alors vite (SHARE_CACHE_INCOMPLETE). */
const TIMEOUT_MS = 5_000;
const MAX_BYTES = 1_000_000;
const PNG_START = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
const JPEG_START = Buffer.from([0xff, 0xd8, 0xff]);
const JPEG_END = Buffer.from([0xff, 0xd9]);
/** La synchro donne `.app` ; un logo saisi par le club vient souvent de `.com`. */
const FFBB_ORIGINS: ReadonlySet<string> = new Set(["https://api.ffbb.app", "https://api.ffbb.com"]);

/**
 * Logo dessinable en data URL. Format reconnu à ses premiers octets, jamais au
 * type annoncé. Un fichier coupé en route est refusé : `next/og` le dessinerait
 * vide, sans erreur.
 */
function toDataUrl(bytes: Buffer): string | null {
  if (bytes.length > MAX_BYTES) return null;
  const isPng = bytes.subarray(0, 4).equals(PNG_START) && bytes.includes("IEND", -64, "latin1");
  const isJpeg = bytes.subarray(0, 3).equals(JPEG_START) && bytes.lastIndexOf(JPEG_END) > bytes.length / 2;
  return isPng || isJpeg ? `data:image/${isPng ? "png" : "jpeg"};base64,${bytes.toString("base64")}` : null;
}

/**
 * Où lire un logo. L'adresse du logo d'un club est libre : le serveur ne va
 * chercher QUE dans notre API et notre stockage, jamais ailleurs (sinon on
 * pourrait lui faire interroger n'importe quelle machine). Les logos de la
 * FFBB passent par l'API : la FFBB refuse l'adresse de Vercel (HTTP 403).
 */
export function logoSource(logoUrl: string): string | null {
  let url: URL;
  try {
    url = new URL(logoUrl);
  } catch {
    return null;
  }
  const asset = FFBB_ORIGINS.has(url.origin) ? /^\/assets\/([0-9a-f-]{36})$/.exec(url.pathname)?.[1] : null;
  if (asset) return `${CLUB_MANAGER_API_URL.replace(/\/$/, "")}/v1/public/logos/${asset}`;
  return url.origin === new URL(publicEnv.NEXT_PUBLIC_SUPABASE_URL).origin ? url.href : null;
}

/** Logo prêt à dessiner (data URL), ou `null` : voir `Crest` (share-image.tsx) pour ce qui prend sa place. */
export async function loadShareLogo(logoUrl: string | null): Promise<string | null> {
  if (!logoUrl) return null;
  const data = /^data:image\/(?:png|jpeg);base64,(.+)$/.exec(logoUrl)?.[1];
  if (data) return toDataUrl(Buffer.from(data, "base64"));
  const source = logoSource(logoUrl);
  if (!source) return null;
  let refusal = "format inconnu ou fichier abîmé";
  try {
    const response = await fetch(source, { redirect: "error", signal: AbortSignal.timeout(TIMEOUT_MS), next: { revalidate: 86_400 } });
    if (!response.ok) refusal = `HTTP ${response.status}`;
    else if (Number(response.headers.get("content-length") ?? 0) <= MAX_BYTES) {
      const logo = toDataUrl(Buffer.from(await response.arrayBuffer()));
      if (logo) return logo;
    }
  } catch {
    refusal = "injoignable";
  }
  logInfo("Logo de partage indisponible", { host: new URL(source).host, refusal });
  return null;
}
