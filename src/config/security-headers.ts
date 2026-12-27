/**
 * En-têtes de sécurité HTTP (LOT-14). Module PUR : aucune lecture
 * d'environnement ici, importable depuis `next.config.ts`, `proxy.ts` et les tests.
 *
 * - `buildCsp` : politique BLOQUANTE des pages, posée par `proxy.ts` avec un
 *   nonce par requête (docs Next, app/guides/content-security-policy.md). Next
 *   lit ce nonce dans l'en-tête de la requête et le met sur ses propres
 *   scripts ; tout autre script est refusé. Cela impose le rendu à la requête
 *   de toutes les pages (`connection()` dans app/layout.tsx).
 * - `securityHeaders` : le reste, fixe, posé par `next.config.ts`.
 *
 * Retour à la simple observation : `CSP_REPORT_ONLY=1` (config/flags.ts).
 * Histoire et décisions : docs/migration/12-csp-report-only.md.
 */

export interface CspOptions {
  /** `NEXT_PUBLIC_SUPABASE_URL` : authentification navigateur (src/lib/supabase/browser.ts:11) et photos signées du stockage (`img-src`). */
  supabaseUrl?: string;
  /** `NEXT_PUBLIC_CLUB_MANAGER_API_URL` (client HTTP, src/lib/api/client.ts:47). */
  apiUrl?: string;
  /** Origines supplémentaires autorisées en `connect-src` (ex. le nouveau back, plus tard). */
  extraConnectOrigins?: readonly string[];
  /** `next dev` exige `'unsafe-eval'` (docs Next, « Development vs Production »). */
  isDev?: boolean;
}

export interface HeaderEntry {
  key: string;
  value: string;
}

/** Origine (`https://hôte[:port]`) d'une URL, ou `null` si absente ou invalide : une variable mal formée ne casse jamais le build. */
export function originOf(url: string | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.origin : null;
  } catch {
    return null;
  }
}

export function buildCsp(nonce: string, options: CspOptions = {}): string {
  const supabase = originOf(options.supabaseUrl);
  const connect = ["'self'", ...[supabase, originOf(options.apiUrl), ...(options.extraConnectOrigins ?? []).map(originOf)].filter((o): o is string => o !== null)];
  const unique = (list: string[]) => [...new Set(list)];

  const directives: Array<[string, string[]]> = [
    ["default-src", ["'self'"]],
    // `'strict-dynamic'` : un script du site peut en charger d'autres (morceaux de Next). `'self'` ne sert qu'aux
    // navigateurs qui l'ignorent.
    ["script-src", ["'self'", `'nonce-${nonce}'`, "'strict-dynamic'", ...(options.isDev ? ["'unsafe-eval'"] : [])]],
    // Attributs `style` partout (planning, couleur du club) : un style n'exécute pas de code.
    ["style-src", ["'self'", "'unsafe-inline'"]],
    // `https:` : l'adresse du logo d'un club est libre, et les logos adverses viennent de la FFBB. Une image
    // n'exécute pas de code. `data:` : logo téléversé (ClubAppearanceForm.tsx) ; Supabase cité pour le `http` local.
    ["img-src", unique(["'self'", "data:", "blob:", "https:", ...(supabase?.startsWith("http:") ? [supabase] : [])])],
    // next/font/google télécharge les polices au build et les sert depuis 'self' (src/app/layout.tsx:3-26).
    ["font-src", ["'self'"]],
    ["connect-src", unique([...connect, ...(options.isDev ? ["ws:"] : [])])],
    ["worker-src", ["'self'"]],
    ["manifest-src", ["'self'"]],
    ["frame-src", ["'none'"]],
    ["object-src", ["'none'"]],
    ["base-uri", ["'self'"]],
    ["form-action", ["'self'"]],
    ["frame-ancestors", ["'none'"]],
  ];

  return directives.map(([name, values]) => `${name} ${values.join(" ")}`).join("; ");
}

/**
 * Fichiers que `proxy.ts` ne voit pas (son `matcher` exclut ces extensions) :
 * sans nonce possible, aucun script n'y est permis. Couvre aussi une page
 * demandée avec une fausse extension (`/public/club/matchs/x.png`) et un SVG
 * ouvert directement.
 */
export const IMAGE_PATHS = "/:path*\\.(svg|png|jpg|jpeg|gif|webp)";
export const IMAGE_CSP = "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; frame-ancestors 'none'";

/**
 * En-têtes fixes, posés sur toutes les réponses. `X-Frame-Options` double
 * `frame-ancestors 'none'` de la CSP (anti-clickjacking, Q-021 décision 2).
 * Volontairement ABSENTS (docs/migration/12-csp-report-only.md) :
 * `Strict-Transport-Security` (laissé à Vercel, Q-021 décision 3), COOP/COEP,
 * et tout `report-uri`/`report-to` (aucun collecteur ; un rapport contiendrait
 * l'URL du document, donc un éventuel `?token=` : R-014).
 */
export function securityHeaders(): HeaderEntry[] {
  return [
    { key: "X-Frame-Options", value: "DENY" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    // Explicite : limite l'URL envoyée en `Referer` entre origines (R-014). C'est déjà le défaut des navigateurs récents.
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    // Aucune caméra/micro/géolocalisation n'est utilisée (aucun getUserMedia / navigator.geolocation dans src/).
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  ];
}
