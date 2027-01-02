/**
 * Mise en page du texte d'une image de partage. `next/og` ne mesure rien pour
 * nous : un nom trop long déborderait ou perdrait une ligne. Les largeurs sont
 * estimées, un peu larges, d'après les polices Inter de `fonts/`.
 */

/**
 * Caractères présents dans nos polices réduites (latin, ponctuation française). Le trait d'union invisible (U+00AD) et
 * U+0149 n'y sont pas. `share-fit.test.ts` compare cette liste aux fichiers.
 */
const COVERED = /[\u0020-\u007e\u00a0-\u00ac\u00ae-\u0148\u014a-\u017f\u2010-\u2015\u2018-\u201e\u2020-\u2022\u2026\u2030\u2039\u203a\u20ac\u2116\u2122]/;

/**
 * Texte dessinable. Un caractère absent de nos polices ferait appeler un
 * service extérieur par `next/og` (emoji, alphabet) : remplacé par son
 * équivalent simple s'il existe, sinon retiré.
 */
export function drawable(text: string): string {
  const plain = Array.from(text.normalize("NFC"), (char) => {
    if (COVERED.test(char)) return char;
    if (/\s/.test(char)) return " ";
    return Array.from(char.normalize("NFKD")).filter((part) => COVERED.test(part)).join("");
  });
  return plain.join("").replace(/\s+/g, " ").trim();
}

/** Largeur estimée, en proportion de la taille du texte. */
function widthOf(text: string): number {
  let width = 0;
  for (const char of text) width += /[MWŒÆmwœŵŴ@%‰№…—―]/.test(char) ? 0.98 : /[\s.,:;·'’!|()\-ijlIftr]/.test(char) ? 0.36 : /[A-ZÀ-Þ0-9]/.test(char) ? 0.72 : 0.58;
  return width;
}

function countLines(text: string, room: number): number {
  let lines = 1;
  let used = 0;
  for (const word of text.split(" ")) {
    const width = widthOf(word);
    if (width > room) return Infinity;
    const next = used === 0 ? width : used + widthOf(" ") + width;
    if (next > room) lines += 1;
    used = next > room ? width : next;
  }
  return lines;
}

interface Room {
  width: number;
  /** Taille voulue, puis la plus petite encore lisible dans une messagerie. */
  max: number;
  min: number;
  lines?: number;
}

export interface FittedText {
  text: string;
  fontSize: number;
  lines: number;
}

/** Plus grande taille qui fait tenir le texte ; à la plus petite, il est coupé par « … », jamais au milieu d'une lettre. */
export function fitText(raw: string, { width, max, min, lines = 1 }: Room): FittedText {
  const text = drawable(raw);
  const room = (fontSize: number) => width / fontSize;
  for (let fontSize = max; fontSize >= min; fontSize -= 1) {
    const used = countLines(text, room(fontSize));
    if (used <= lines) return { text, fontSize, lines: used };
  }
  let kept = text;
  let used: number;
  do {
    kept = kept.slice(0, -1).trimEnd();
    used = countLines(`${kept}…`, room(min));
  } while (kept && used > lines);
  return { text: `${kept}…`, fontSize: min, lines: used };
}
