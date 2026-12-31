/**
 * Constantes de configuration produit (pas de secret ici, ce fichier est
 * importable côté client comme côté serveur).
 */

/** Nom de la plateforme elle-même (hors contexte club, ex: /platform, chooser). Jamais un nom de club en dur — voir docs/MULTI_TENANCY.md §17. */
export const PLATFORM_NAME = "Ball Manager";

/**
 * Chemins accessibles sans session. Tout le reste de l'application est
 * protégé par défaut (voir `src/proxy.ts`) : plutôt qu'une liste des
 * routes protégées à maintenir à chaque nouveau module, on maintient une
 * liste courte des routes publiques.
 */
/**
 * `/public` (retour du club, 2026-09-29) : accès sans compte aux Tables de
 * marque, voir ball-manager-back/docs/PUBLIC_TABLE_ACCESS.md — l'identité
 * vient d'un jeton personnel, jamais d'une session Supabase.
 */
export const PUBLIC_PATHS = ["/login", "/public", "/bienvenue", "/mot-de-passe-oublie", "/.well-known", "/api/aasa", "/api/session", "/confidentialite", "/support", "/suppression-compte", "/robots.txt", "/sitemap.xml"];

/**
 * Connexion après un refus de l'API. Le paramètre évite une boucle : fermée depuis un autre appareil, la session paraît
 * encore bonne ici jusqu'à la fin de son jeton, et `/login` renverrait aussitôt vers la page refusée.
 */
export const SESSION_CLOSED_PATH = "/login?session=fermee";

/** Adresse officielle du site : liens canoniques, plan du site, images de partage. */
export const SITE_URL = "https://www.ball-manager.fr";

/**
 * Clubs absents de Google : le club de démonstration de la revue des stores (données inventées). L'API ne le cache pas
 * toujours : `DEMO_CLUB_VISIBLE` (ball-manager-back) le montre dans l'app le temps d'une revue.
 */
const CLUBS_HIDDEN_FROM_SEARCH: ReadonlySet<string> = new Set(["club-demo"]);

export function isClubSearchable(clubSlug: string): boolean {
  return !CLUBS_HIDDEN_FROM_SEARCH.has(clubSlug);
}
