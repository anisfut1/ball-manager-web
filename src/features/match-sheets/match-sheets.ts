import type { MatchSheetToCollectDto } from "@/lib/api/matchSheets";

/**
 * Écran de recherche des rencontres dans FBI (EX-04). Simple lien, ouvert par
 * la personne : Ball Manager n'envoie aucune requête à cette adresse et ne vise
 * jamais le téléchargement d'une feuille (EX-05, EX-06).
 */
export const FBI_SEARCH_URL = "https://extranet.ffbb.com/fbi/rechercherRencontreSaisieResultat.fbi";

const FBI_FIELD = "rechercheRencontreSaisieResultatForm.rechercherRencontreSaisieResultatBean.";
/** Identifiants de saison du formulaire FBI (ball-manager-back, docs/FBI.md). Saison absente : FBI garde la saison en cours. */
const FBI_SEASON_IDS: Record<string, string> = { "2025-2026": "1036", "2026-2027": "1037" };

/**
 * Recherche d'UN match, saison et numéro dans l'adresse ; préremplissage par FBI pas encore
 * confirmé, d'où le numéro copié au clic (demande du club,
 * 2026-12-29, qui remplace CA-11 sur ce point). FBI lance la recherche et le
 * téléchargement sur un clic de la personne, jamais à l'ouverture du lien.
 */
export function fbiMatchSearchUrl(match: MatchSheetToCollectDto): string {
  const url = new URL(FBI_SEARCH_URL);
  const seasonId = match.season ? FBI_SEASON_IDS[match.season] : undefined;
  if (seasonId) url.searchParams.set(`${FBI_FIELD}idSaison`, seasonId);
  if (match.numero) url.searchParams.set(`${FBI_FIELD}numeroRencontre`, match.numero);
  return url.toString();
}

export function sheetTitle(match: MatchSheetToCollectDto): string {
  return `${match.homeTeam ?? "Équipe inconnue"} – ${match.awayTeam ?? "Équipe inconnue"}`;
}

/** « sam. 19 déc. 2026, 20:00 » */
export function sheetDate(match: MatchSheetToCollectDto): string {
  if (!match.matchDatetime) return "Date inconnue";
  return new Date(match.matchDatetime).toLocaleString("fr-FR", { timeZone: "Europe/Paris", weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}
