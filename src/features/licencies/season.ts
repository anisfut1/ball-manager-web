import type { LicencieMatchDto } from "@/lib/api/licencies";

const average = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });

/** Les trois chiffres de la fiche. Moyenne et meilleur : seulement les matchs dont la feuille donne les points. */
export function seasonFigures(matches: readonly LicencieMatchDto[]): { label: string; value: string }[] {
  const points = matches.flatMap((m) => m.stats?.points ?? []);
  return [
    { label: matches.length > 1 ? "matchs" : "match", value: String(matches.length) },
    { label: "points par match", value: points.length ? average.format(points.reduce((a, b) => a + b, 0) / points.length) : "–" },
    { label: "meilleur", value: points.length ? String(Math.max(...points)) : "–" },
  ];
}
