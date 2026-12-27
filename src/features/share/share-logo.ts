import "server-only";
import { publicEnv } from "@/config/env.public";
import { logInfo } from "@/lib/logger";

/** L'API peut avoir à demander le logo à la FFBB (4 s au plus). */
const TIMEOUT_MS = 5_000;
const MAX_BYTES = 1_000_000;
const FFBB_ORIGIN = "https://api.ffbb.app";

/** Formats que le moteur d'images sait dessiner, reconnus à leurs premiers octets (jamais au type annoncé). */
function imageType(bytes: Uint8Array): string | null {
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  return null;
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
  const asset = url.origin === FFBB_ORIGIN ? /^\/assets\/([0-9a-f-]{36})$/.exec(url.pathname)?.[1] : null;
  if (asset) return `${publicEnv.NEXT_PUBLIC_CLUB_MANAGER_API_URL.replace(/\/$/, "")}/v1/public/logos/${asset}`;
  return url.origin === new URL(publicEnv.NEXT_PUBLIC_SUPABASE_URL).origin ? url.href : null;
}

/** Logo prêt à dessiner (data URL), ou `null` : voir `Tile` (share-image.tsx) pour ce qui prend sa place. */
export async function loadShareLogo(logoUrl: string | null): Promise<string | null> {
  if (!logoUrl) return null;
  if (logoUrl.startsWith("data:")) return /^data:image\/(png|jpeg);base64,/.test(logoUrl) && logoUrl.length < MAX_BYTES * 1.4 ? logoUrl : null;
  const source = logoSource(logoUrl);
  if (!source) return null;
  let refusal = "format inconnu";
  try {
    const response = await fetch(source, { redirect: "error", signal: AbortSignal.timeout(TIMEOUT_MS), next: { revalidate: 86_400 } });
    if (!response.ok) refusal = `HTTP ${response.status}`;
    else if (Number(response.headers.get("content-length") ?? 0) <= MAX_BYTES) {
      const bytes = new Uint8Array(await response.arrayBuffer());
      const type = imageType(bytes);
      if (type && bytes.length <= MAX_BYTES) return `data:${type};base64,${Buffer.from(bytes).toString("base64")}`;
    }
  } catch {
    refusal = "injoignable";
  }
  logInfo("Logo de partage indisponible", { host: new URL(source).host, refusal });
  return null;
}
