import type { MatchSheetToCollectDto } from "@/lib/api/matchSheets";

/**
 * Écran de recherche des rencontres dans FBI (EX-04). Simple lien, ouvert par
 * la personne : Ball Manager n'envoie aucune requête à cette adresse, ne
 * remplit rien et ne vise jamais le téléchargement d'une feuille (EX-05, EX-06).
 */
export const FBI_SEARCH_URL = "https://extranet.ffbb.com/fbi/rechercherRencontreSaisieResultat.fbi";

export function sheetTitle(match: MatchSheetToCollectDto): string {
  return `${match.homeTeam ?? "Équipe inconnue"} – ${match.awayTeam ?? "Équipe inconnue"}`;
}

/** « sam. 19 déc. 2026, 20:00 » */
export function sheetDate(match: MatchSheetToCollectDto): string {
  if (!match.matchDatetime) return "Date inconnue";
  return new Date(match.matchDatetime).toLocaleString("fr-FR", { timeZone: "Europe/Paris", weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}
