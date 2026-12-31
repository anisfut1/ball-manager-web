export interface LandingClub {
  slug: string;
  name: string;
  logoUrl: string | null;
}

/** Au-delà, la page propose une recherche au lieu d'une liste. */
export const LIST_LIMIT = 6;

const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

/** Clubs dont le nom contient tous les mots tapés (ou leur début), dans n'importe quel ordre, sans accents ni majuscules. */
export function searchClubs<T extends { name: string }>(clubs: readonly T[], query: string): T[] {
  const words = plain(query).split(" ").filter(Boolean);
  return words.length === 0 ? [] : clubs.filter((club) => words.every((word) => ` ${plain(club.name)}`.includes(` ${word}`)));
}

export const byName = <T extends { name: string }>(clubs: readonly T[]): T[] => [...clubs].sort((a, b) => a.name.localeCompare(b.name, "fr"));
