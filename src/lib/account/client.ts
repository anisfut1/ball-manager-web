import { closeAccountSession, refreshAccount, type AccountSessionDto } from "@/lib/api/accounts";
import { ApiError } from "@/lib/api/errors";

/**
 * Session du COMPTE dans le navigateur. Les jetons sont gardés par le
 * serveur web dans un cookie HttpOnly (`/public/{slug}/compte/session`) ; le
 * jeton d'accès n'est qu'en mémoire de la page, jamais dans un stockage JS.
 */
const headers = { "Content-Type": "application/json", "x-bm-csrf": "1" };
const url = (clubSlug: string) => `/public/${encodeURIComponent(clubSlug)}/compte/session`;

let cached: { slug: string; accessToken: string; expiresAt: number } | null = null;
let inflight: Promise<string | null> | null = null;
/**
 * La session de l'espace club sert aussi ici, sauf juste après `forget` (jeton refusé par l'API) : la reprendre
 * aussitôt tournerait en boucle. Levé par toute vraie connexion ou déconnexion, et au rechargement de la page.
 */
let ignoreClubSession = false;
export function setIgnoreClubSession(ignore: boolean): void {
  ignoreClubSession = ignore;
}

/**
 * Dernière lecture ratée : `"session"` = une session existe mais n'a pas pu être renouvelée ; `"unknown"` = le site
 * n'a pas répondu, on ne sait pas. À ne pas prendre pour une déconnexion.
 */
let failure: "session" | "unknown" | null = null;
export const accountSessionFailure = (): "session" | "unknown" | null => failure;
const listeners = new Set<() => void>();

/** Préfixe des « jetons » de compte dans la liste des personnes de l'appareil : `as:<licencieId>`. */
export const ACCOUNT_TOKEN_PREFIX = "as:";

export function isAccountToken(token: string): boolean {
  return token.startsWith(ACCOUNT_TOKEN_PREFIX);
}

export function accountToken(licencieId: string): string {
  return `${ACCOUNT_TOKEN_PREFIX}${licencieId}`;
}

export function licencieIdOfAccountToken(token: string): string {
  return token.slice(ACCOUNT_TOKEN_PREFIX.length);
}

/** Changement de compte (connexion, déconnexion) : pour que l'identité se recharge. */
export function onAccountChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Slug du club courant, retenu par le fournisseur d'identité pour les appels sans slug. */
let currentSlug: string | null = null;
export function setAccountClubSlug(slug: string): void {
  currentSlug = slug;
}

async function load(slug: string, retried = false): Promise<string | null> {
  failure = null;
  try {
    const res = await fetch(url(slug), { headers: { "x-bm-csrf": "1" }, credentials: "same-origin", cache: "no-store" });
    if (!res.ok) {
      if (res.status >= 500) failure = "unknown";
      return null;
    }
    const data = (await res.json()) as { accessToken?: string; expiresAt?: string; refreshToken?: string; source?: "club" };
    if (data.source === "club" && ignoreClubSession) return null;
    if (data.accessToken && data.expiresAt) {
      cached = { slug, accessToken: data.accessToken, expiresAt: new Date(data.expiresAt).getTime() };
      return data.accessToken;
    }
    if (data.refreshToken) {
      let session: AccountSessionDto;
      try {
        session = await refreshAccount(data.refreshToken);
      } catch (err) {
        // On ne déconnecte que si le serveur refuse VRAIMENT la session (jeton révoqué,
        // compte supprimé). Réseau coupé, 429 ou 5xx : on garde le cookie et on
        // réessaiera au prochain chargement, pour rester connecté le plus longtemps possible.
        if (err instanceof ApiError && (err.status === 400 || err.status === 401)) {
          await fetch(url(slug), { method: "DELETE", headers, credentials: "same-origin" }).catch(() => undefined);
          // Le cookie est parti : la session de l'espace club, si elle est ouverte, prend le relais. Une seule fois.
          return retried ? null : load(slug, true);
        }
        failure = "session";
        return null;
      }
      if (await saveSession(slug, session, true)) return session.accessToken;
      // Fermée ou déplacée par un autre onglet pendant le renouvellement : on relit ce qui est ouvert maintenant.
      cached = null;
      return retried ? null : load(slug, true);
    }
    return null;
  } catch {
    failure = "unknown";
    return null;
  }
}

/** Jeton d'accès du compte connecté sur ce navigateur, ou `null`. */
export async function getAccountAccessToken(slug: string | null = currentSlug): Promise<string | null> {
  if (!slug) return null;
  if (cached && cached.slug === slug && cached.expiresAt - Date.now() > 60_000) return cached.accessToken;
  inflight ??= load(slug).finally(() => {
    inflight = null;
  });
  return inflight;
}

/** Écrit le cookie. `false` : renouvellement refusé, la session n'existe plus sur ce navigateur. */
async function saveSession(slug: string, session: AccountSessionDto, renewal: boolean): Promise<boolean> {
  cached = { slug, accessToken: session.accessToken, expiresAt: new Date(session.expiresAt).getTime() };
  const response = await fetch(url(slug), { method: "POST", headers, credentials: "same-origin", body: JSON.stringify({ accessToken: session.accessToken, refreshToken: session.refreshToken, expiresAt: session.expiresAt, renewal }) }).catch(() => null);
  return response?.status !== 409;
}

/** Après connexion ou création de compte : garde la session sur ce navigateur. */
export async function storeAccountSession(slug: string, session: AccountSessionDto, options: { notify?: boolean } = {}): Promise<void> {
  ignoreClubSession = false;
  await saveSession(slug, session, false);
  if (options.notify !== false) listeners.forEach((l) => l());
}

/** Oublie le jeton gardé en mémoire de la page : la session a été fermée dans un autre onglet. */
export function forgetCachedAccount(): void {
  cached = null;
}

/** Efface le cookie ; rend le jeton de rafraîchissement qu'il contenait. */
async function clearAccountCookie(slug: string): Promise<string | null> {
  const response = await fetch(url(slug), { method: "DELETE", headers, credentials: "same-origin" }).catch(() => null);
  const body = response?.ok ? ((await response.json().catch(() => null)) as { refreshToken?: string | null } | null) : null;
  return body?.refreshToken ?? null;
}

/**
 * Déconnexion du compte : le cookie est effacé tout de suite, puis la session est fermée côté API, pour qu'un jeton
 * copié avant ne serve plus. API injoignable : la personne est quand même déconnectée de ce navigateur.
 */
export async function signOutAccount(slug: string): Promise<void> {
  const refreshing = inflight; // Relevé avant tout appel : il peut se terminer pendant l'effacement.
  cached = null;
  let refreshToken = await clearAccountCookie(slug);
  if (refreshing) {
    // Un rafraîchissement déjà parti réécrit le cookie en se terminant : on l'attend, puis on efface de nouveau.
    await refreshing.catch(() => null);
    cached = null;
    refreshToken = (await clearAccountCookie(slug)) ?? refreshToken;
  }
  if (refreshToken) await closeAccountSession(refreshToken).catch(() => undefined);
  listeners.forEach((l) => l());
}
