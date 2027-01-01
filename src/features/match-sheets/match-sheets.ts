import { displayName } from "@/lib/ui/display-name";
import type { MatchSheetToCollectDto } from "@/lib/api/matchSheets";

/**
 * Écran de recherche des rencontres dans FBI (EX-04). Simple lien, ouvert par
 * la personne : Ball Manager n'envoie aucune requête à cette adresse et ne vise
 * jamais le téléchargement d'une feuille (EX-05, EX-06). FBI ignore tout critère
 * passé dans l'adresse (numéro et dates essayés par le club le 2026-12-29).
 */
export const FBI_SEARCH_URL = "https://extranet.ffbb.com/fbi/rechercherRencontreSaisieResultat.fbi";

export function sheetTitle(match: MatchSheetToCollectDto): string {
  return `${displayName(match.homeTeam) || "Équipe inconnue"} – ${displayName(match.awayTeam) || "Équipe inconnue"}`;
}

/** « Samedi 19 décembre, 20:00 » */
export function sheetDate(match: MatchSheetToCollectDto): string {
  if (!match.matchDatetime) return "Date inconnue";
  const date = new Date(match.matchDatetime);
  const day = date.toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", weekday: "long", day: "numeric", month: "long" });
  return `${day.charAt(0).toUpperCase()}${day.slice(1)}, ${date.toLocaleTimeString("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" })}`;
}

/** Mots d'un nom d'équipe ou de fichier, sans accent : « St Gély Basketball - 3 » donne ST, GELY, BASKETBALL, 3. */
const words = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .split(/[^A-Z0-9]+/);

/** Trop courants dans les noms de clubs pour en reconnaître un. */
const COMMON_WORDS = new Set(["BASKET", "BASKETBALL", "BALL", "CLUB", "SPORT", "SPORTS", "SPORTIF", "SPORTIVE", "ASSOCIATION", "UNION", "ENTENTE", "ETOILE", "AVENIR", "SAINT", "SAINTE", "LES", "DES", "SUR"]);

/** L'adversaire est dans le nom du fichier : plus de la moitié de ses mots distinctifs s'y trouvent. */
function namesOpponent(filename: string, opponent: string | null): boolean {
  const distinctive = words(opponent ?? "").filter((word) => /^[A-Z]{3,}$/.test(word) && !COMMON_WORDS.has(word));
  const inFile = new Set(words(filename));
  return distinctive.filter((word) => inFile.has(word)).length * 2 > distinctive.length;
}

/** Division et numéro d'après le nom donné par FBI : « 0034_CDSM_A_123_EQUIPE-2_ADVERSAIRE-3.zip » (comité, division, poule, numéro, équipes). */
export function parseSheetFilename(filename: string): { division: string; numero: number } | null {
  const [, division, , numero] = filename.split("_");
  return division && numero && /^\d+$/.test(numero) ? { division: division.toUpperCase(), numero: Number(numero) } : null;
}

export type FileMatch =
  | { kind: "match"; match: MatchSheetToCollectDto }
  /** Nom bien lu, mais aucune feuille attendue pour ce match : déjà reçue le plus souvent. */
  | { kind: "not_expected" }
  /** Nom illisible, ou qui ne concorde pas entièrement : à la personne de choisir le match. */
  | { kind: "unsure" };

/**
 * Le match de ce fichier parmi ceux qui attendent une feuille, jamais au
 * hasard : division, numéro ET adversaire doivent concorder. Le numéro n'est
 * pas unique au club, et le nom ne dit pas la saison : un vieux ZIP peut porter
 * la même division et le même numéro. FBI abrège parfois la division (« CDSM »
 * pour « CDSM-8 »).
 */
export function findMatchForFile(filename: string, missing: readonly MatchSheetToCollectDto[]): FileMatch {
  const file = parseSheetFilename(filename);
  if (!file) return { kind: "unsure" };
  const sameNumber = missing.filter((match) => match.numero !== null && Number(match.numero) === file.numero);
  const candidates = sameNumber.filter((match) => !match.divisionCode || match.divisionCode.toUpperCase().startsWith(file.division));
  if (candidates.length === 0) return { kind: "not_expected" };
  const confirmed = candidates.filter((match) => match.divisionCode && namesOpponent(filename, match.opponent));
  return confirmed.length === 1 ? { kind: "match", match: confirmed[0]! } : { kind: "unsure" };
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
