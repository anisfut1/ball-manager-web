/** Marqueur « licencié déjà reconnu sur ce navigateur » — jamais le jeton lui-même. */
export const KNOWN_COOKIE = "scsb-public-known";

/** Club de ce licencié, lisible depuis `/` (le marqueur ci-dessus ne l'est que sous `/public/{slug}`) : la page d'accueil l'envoie chez lui. */
export const HOME_CLUB_COOKIE = "bm-home-club";
const YEAR_SECONDS = 60 * 60 * 24 * 365;

/** Côté navigateur seulement. Ne plus être reconnu dans un club n'efface pas le repère d'un autre. Cookies bloqués : l'entrée retombe simplement sur les pages publiques. */
export function setKnownCookie(clubSlug: string, known: boolean): void {
  try {
    document.cookie = `${KNOWN_COOKIE}=${known ? "1" : ""}; Path=/public/${clubSlug}; Max-Age=${known ? YEAR_SECONDS : 0}; SameSite=Lax`;
    if (known) document.cookie = `${HOME_CLUB_COOKIE}=${encodeURIComponent(clubSlug)}; Path=/; Max-Age=${YEAR_SECONDS}; SameSite=Lax`;
    else if (document.cookie.split("; ").includes(`${HOME_CLUB_COOKIE}=${encodeURIComponent(clubSlug)}`)) forgetHomeClub();
  } catch {
    // Voir ci-dessus.
  }
}

/** Déconnexion : `/` redevient la page d'accueil. */
export function forgetHomeClub(): void {
  document.cookie = `${HOME_CLUB_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
}
