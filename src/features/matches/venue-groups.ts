import type { MatchListItemDto } from "@/lib/api/matches";
import { displayName } from "@/lib/ui/display-name";

/**
 * Matchs à domicile regroupés par gymnase RÉEL, celui que la FFBB écrit
 * (`venueLabel`) : aucun nom de salle n'est écrit dans le code (plan 23),
 * la page marche donc pour tous les clubs. Même règle dans l'app
 * (`home-venues.ts`).
 */
export interface VenueGroup {
  key: string;
  label: string;
  matches: MatchListItemDto[];
}

/** Mots qui ne distinguent pas une salle d'une autre. */
const GENERIC = new Set(["GYMNASE", "SALLE", "COMPLEXE", "HALLE", "PALAIS", "ESPACE", "CENTRE", "STADE", "SPORT", "SPORTS", "SPORTIF", "SPORTIVE", "OMNISPORTS", "MUNICIPAL", "MUNICIPALE", "DE", "DU", "DES", "LA", "LE", "LES", "D", "L", "ET"]);

/** Mots en capitales, sans accents ni ponctuation. */
function words(label: string): string[] {
  return label
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .split(/[^A-Z0-9]+/)
    .filter(Boolean);
}

/** « Gymnase Clavel » désigne « Gymnase Maurice Clavel » ; « Salle Moulin 2 » n'est pas « Salle Moulin ». */
function isShortFor(short: readonly string[], long: readonly string[]): boolean {
  if (short.length === 0 || !short.every((w) => long.includes(w))) return false;
  return long.filter((w) => !short.includes(w)).every((w) => w.length > 1 && !/\d/.test(w));
}

/** Gymnase le plus utilisé d'abord ; les matchs sans salle connue à la fin (« Autre salle »). */
export function groupByVenue(matches: readonly MatchListItemDto[]): VenueGroup[] {
  const spellings = new Map<string, { raw: string; own: string[]; matches: MatchListItemDto[] }>();
  const unknown: MatchListItemDto[] = [];
  for (const m of matches) {
    const all = m.venueLabel ? words(m.venueLabel) : [];
    if (all.length === 0) {
      unknown.push(m);
      continue;
    }
    // Sans mot propre (« Palais des sports »), le nom entier fait la différence.
    const own = [...new Set(all.filter((w) => !GENERIC.has(w)))].sort();
    const key = own.length ? own.join(" ") : all.join(" ");
    const entry = spellings.get(key);
    if (entry) entry.matches.push(m);
    else spellings.set(key, { raw: m.venueLabel!, own, matches: [m] });
  }

  const groups = new Map<string, VenueGroup>();
  for (const [key, entry] of spellings) {
    const longer = [...spellings].filter(([other, e]) => other !== key && isShortFor(entry.own, e.own));
    // Deux gymnases possibles : on ne choisit pas à la place du club.
    const target = longer.length === 1 ? longer[0]! : ([key, entry] as const);
    const group = groups.get(target[0]) ?? { key: target[0], label: displayName(target[1].raw), matches: [] };
    group.matches.push(...entry.matches);
    groups.set(target[0], group);
  }
  const sorted = [...groups.values()].sort((a, b) => b.matches.length - a.matches.length || a.label.localeCompare(b.label, "fr"));
  return unknown.length ? [...sorted, { key: "autre", label: "Autre salle", matches: unknown }] : sorted;
}
