import "server-only";
import { publicEnv } from "@/config/env.public";
import { logInfo } from "@/lib/logger";

const TIMEOUT_MS = 2_000;
const MAX_BYTES = 1_000_000;
const FFBB_ORIGIN = "https://api.ffbb.app";

/** Formats que le moteur d'images sait dessiner, reconnus à leurs premiers octets (jamais au type annoncé). */
function imageType(bytes: Uint8Array): string | null {
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  return null;
}

/**
 * Adresses à essayer. L'adresse du logo d'un club est libre : le serveur ne
 * va chercher QUE chez la FFBB et dans notre stockage, jamais ailleurs (sinon
 * on pourrait lui faire interroger n'importe quelle machine).
 */
export function logoCandidates(logoUrl: string): string[] {
  let url: URL;
  try {
    url = new URL(logoUrl);
  } catch {
    return [];
  }
  if (url.origin === FFBB_ORIGIN) {
    const png = new URL(url);
    png.searchParams.set("format", "png");
    png.searchParams.set("width", "300");
    return [url.href, png.href];
  }
  return url.origin === new URL(publicEnv.NEXT_PUBLIC_SUPABASE_URL).origin ? [url.href] : [];
}

/** Logo prêt à dessiner (data URL), ou `null` : les initiales du club prennent alors sa place. */
export async function loadShareLogo(logoUrl: string | null): Promise<string | null> {
  if (!logoUrl) return null;
  if (logoUrl.startsWith("data:")) return /^data:image\/(png|jpeg);base64,/.test(logoUrl) && logoUrl.length < MAX_BYTES * 1.4 ? logoUrl : null;
  let refusal = "format inconnu";
  const candidates = logoCandidates(logoUrl);
  for (const candidate of candidates) {
    try {
      const response = await fetch(candidate, { redirect: "error", signal: AbortSignal.timeout(TIMEOUT_MS), next: { revalidate: 86_400 } });
      if (!response.ok) refusal = `HTTP ${response.status}`;
      if (!response.ok || Number(response.headers.get("content-length") ?? 0) > MAX_BYTES) continue;
      const bytes = new Uint8Array(await response.arrayBuffer());
      const type = imageType(bytes);
      if (type && bytes.length <= MAX_BYTES) return `data:${type};base64,${Buffer.from(bytes).toString("base64")}`;
    } catch {
      refusal = "injoignable";
    }
  }
  // Les initiales prennent la place. À savoir : la FFBB a déjà refusé les adresses de Vercel (HTTP 403).
  if (candidates.length > 0) logInfo("Logo de partage indisponible", { host: new URL(candidates[0]!).host, refusal });
  return null;
}
