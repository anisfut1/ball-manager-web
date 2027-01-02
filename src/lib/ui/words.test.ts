import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/** Mots qu'on n'écrit pas (`design-system/REGLES_UI.md`, tableaux 5, 7, 8) : cherchés dans les phrases des écrans, jamais dans les commentaires. */
const FORBIDDEN: readonly [string, RegExp][] = [
  ["« … indisponible », pas « Impossible de … »", /\bImpossible d(?:e |')/],
  ["« mise à jour », pas « synchronisation »", /synchroni[sz]/i],
  ["« Connexions », pas « Intégrations »", /\bIntégrations\b/],
  ["une phrase, pas « Erreur … »", /^Erreur/],
  ["une virgule, pas un point au milieu", /\S · \S/],
  ["un bouton dit ce qu'il fait", /^(OK|Valider|Confirmer|Soumettre|Sauvegarder|Éditer|Recharger)$/],
  ["contre ou à, pas « vs »", /\bvs\b/],
];
/** Seule exception (plan 42) : entre les deux logos de l'affiche du prochain match. */
const POSTER = /^src\/features\/public-home\/NextMatchCard\.tsx : vs$/;

/** Documents, pas écrans : feuille imprimée du gymnase, pages légales, titres d'onglet. */
const DOCUMENT = /reservation-salle|confidentialite|suppression-compte|support\/|\/page\.tsx$|layout\.tsx$/;

/** Textes reçus de l'API, traduits ici : ils partiront quand ses messages changeront. */
const FROM_API = /^dans Intégrations$|replace\(/;

describe("mots des écrans", () => {
  const files = ["src/app", "src/components", "src/features"].flatMap((dir) =>
    readdirSync(dir, { recursive: true, encoding: "utf8" })
      .filter((name) => /\.tsx?$/.test(name) && !name.includes(".test."))
      .map((name) => join(dir, name)),
  );

  it.each(FORBIDDEN)("%s", (_rule, pattern) => {
    const found = files.flatMap((file) =>
      [...readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, "").matchAll(/"([^"\n]{2,})"|`([^`\n]{2,})`|>([^<>{}]{2,})</g)]
        .map((match) => (match[1] ?? match[2] ?? match[3])!.trim())
        .filter((text) => pattern.test(text) && !(text.includes(" · ") && DOCUMENT.test(file)) && !FROM_API.test(text))
        .map((text) => `${file} : ${text}`)
        .filter((line) => !POSTER.test(line)),
    );
    expect(files.length).toBeGreaterThan(200);
    expect(found).toEqual([]);
  });
});
