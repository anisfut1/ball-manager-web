import type { MatchSheetToCollectDto } from "@/lib/api/matchSheets";

/**
 * Écran de recherche des rencontres dans FBI (EX-04). Simple lien, ouvert par
 * la personne : Ball Manager n'envoie aucune requête à cette adresse et ne vise
 * jamais le téléchargement d'une feuille (EX-05, EX-06). FBI ignore tout critère
 * passé dans l'adresse (numéro et dates essayés par le club le 2026-12-29).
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

/** Lettres et chiffres seulement, sans accent : « St Gély Basketball - 3 » et « ST_GELY_BASKETBALL-3 » se valent. */
const compact = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[^a-zA-Z0-9]/g, "")
    .toUpperCase();

/** Division et numéro d'après le nom donné par FBI : « 0034_CDSM_A_123_EQUIPE-2_ADVERSAIRE-3.zip ». */
export function parseSheetFilename(filename: string): { division: string; numero: string } | null {
  const [, division, ...rest] = filename.split("_");
  const numero = rest.find((part) => /^\d+$/.test(part));
  return division && numero ? { division: division.toUpperCase(), numero: String(Number(numero)) } : null;
}

/**
 * Le match de ce fichier parmi ceux qui attendent une feuille, sinon `null` :
 * jamais de choix au hasard. Un numéro n'est pas unique au club, il faut donc
 * aussi la division ; quand FBI l'abrège (« CDSM » pour « CDSM-8 ») ou qu'elle
 * est inconnue ici, le nom de l'adversaire doit confirmer.
 */
export function findMatchForFile(filename: string, missing: readonly MatchSheetToCollectDto[]): MatchSheetToCollectDto | null {
  const file = parseSheetFilename(filename);
  if (!file) return null;
  const name = compact(filename);
  const namesTeam = (team: string | null) => team !== null && compact(team).length >= 4 && name.includes(compact(team));
  const candidates = missing.filter((match) => {
    if (!match.numero || String(Number(match.numero)) !== file.numero) return false;
    const code = match.divisionCode?.toUpperCase() ?? null;
    if (code === file.division) return true;
    return (code === null || code.startsWith(file.division)) && (namesTeam(match.homeTeam) || namesTeam(match.awayTeam));
  });
  return candidates.length === 1 ? candidates[0]! : null;
}

export interface SheetWeek {
  key: string;
  /** « Semaine du 7 décembre », ou « Date inconnue ». */
  label: string;
  /** Dates du premier et du dernier match, au format de la recherche FBI (« 13/12/2026 »). */
  from: string | null;
  to: string | null;
  /** Du plus ancien au plus récent, comme dans les résultats de FBI. */
  matches: MatchSheetToCollectDto[];
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Matchs par semaine (lundi à dimanche, heure de Paris), la plus récente d'abord : une recherche FBI par semaine. */
export function groupByWeek(matches: readonly MatchSheetToCollectDto[]): SheetWeek[] {
  const weeks = new Map<string, SheetWeek>();
  const sorted = [...matches].sort((a, b) => (a.matchDatetime ?? "").localeCompare(b.matchDatetime ?? ""));
  for (const match of sorted) {
    const day = match.matchDatetime ? new Date(match.matchDatetime).toLocaleDateString("fr-CA", { timeZone: "Europe/Paris" }) : null;
    const date = day ? new Date(`${day}T00:00:00Z`) : null;
    const monday = date ? new Date(date.getTime() - ((date.getUTCDay() + 6) % 7) * DAY_MS) : null;
    const key = monday?.toISOString().slice(0, 10) ?? "";
    const fbiDate = day ? day.split("-").reverse().join("/") : null;
    const week = weeks.get(key) ?? {
      key,
      label: monday ? `Semaine du ${monday.toLocaleDateString("fr-FR", { timeZone: "UTC", day: "numeric", month: "long" })}` : "Date inconnue",
      from: fbiDate,
      to: fbiDate,
      matches: [],
    };
    week.to = fbiDate;
    week.matches.push(match);
    weeks.set(key, week);
  }
  return [...weeks.values()].sort((a, b) => b.key.localeCompare(a.key));
}
