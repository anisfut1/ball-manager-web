import type { CoachBoardDto, CoachBoardEventDto } from "@/lib/api/teamLife";

export type Answer = CoachBoardEventDto["players"][number]["answer"];
export type Mark = CoachBoardDto["history"]["players"][number]["marks"][number];

/** Mots d'une vue selon l'étape : [un seul, plusieurs]. Même texte dans l'app. */
const WORDS: Record<Exclude<CoachBoardEventDto["stage"], "MATCH_NOT_ASKED">, { headline: [string, string]; groups: Record<Answer, [string, string]>; counts: Record<Answer, [string, string]> }> = {
  TRAINING: { headline: ["joueur vient", "joueurs viennent"], groups: { YES: ["Vient", "Viennent"], MAYBE: ["Incertain", "Incertains"], NO: ["Absent", "Absents"], NONE: ["Sans réponse", "Sans réponse"] }, counts: { YES: ["présent", "présents"], MAYBE: ["incertain", "incertains"], NO: ["absent", "absents"], NONE: ["sans réponse", "sans réponse"] } },
  MATCH_AVAILABILITY: { headline: ["joueur disponible", "joueurs disponibles"], groups: { YES: ["Disponible", "Disponibles"], MAYBE: ["Incertain", "Incertains"], NO: ["Indisponible", "Indisponibles"], NONE: ["Sans réponse", "Sans réponse"] }, counts: { YES: ["disponible", "disponibles"], MAYBE: ["incertain", "incertains"], NO: ["indisponible", "indisponibles"], NONE: ["sans réponse", "sans réponse"] } },
  MATCH_CONVOCATION: { headline: ["convocation confirmée", "convocations confirmées"], groups: { YES: ["Confirmé", "Confirmés"], MAYBE: ["Incertain", "Incertains"], NO: ["Ne vient pas", "Ne viennent pas"], NONE: ["En attente", "En attente"] }, counts: { YES: ["confirmé", "confirmés"], MAYBE: ["incertain", "incertains"], NO: ["refus", "refus"], NONE: ["en attente", "en attente"] } },
};

const plural = ([one, many]: [string, string], n: number) => (n > 1 ? many : one);
export const ANSWERS: readonly Answer[] = ["YES", "MAYBE", "NO", "NONE"];

/** Ordre des chiffres, le même que dans la séance. */
const COUNT_ORDER: readonly Answer[] = ["YES", "NO", "MAYBE", "NONE"];

/** Groupes de joueurs non vides, dans l'ordre de lecture ; `null` si rien n'a encore été demandé. */
export function boardGroups(event: CoachBoardEventDto) {
  if (event.stage === "MATCH_NOT_ASKED") return null;
  const words = WORDS[event.stage];
  const yes = event.players.filter((p) => p.answer === "YES").length;
  return {
    yes,
    total: event.players.length,
    headline: `${plural(words.headline, yes)}, sur ${event.players.length}`,
    /** Toujours les quatre, zéro compris (« Incertain » absent des convocations). */
    counts: COUNT_ORDER.filter((answer) => answer !== "MAYBE" || event.stage !== "MATCH_CONVOCATION").map((answer) => {
      const value = event.players.filter((p) => p.answer === answer).length;
      return { answer, value, label: plural(words.counts[answer], value) };
    }),
    groups: ANSWERS.map((answer) => ({ answer, players: event.players.filter((p) => p.answer === answer) }))
      .filter((g) => g.players.length > 0)
      .map((g) => ({ ...g, label: plural(words.groups[g.answer], g.players.length) })),
  };
}

/** Les `size` dernières séances relevées : absences et moyenne recomptées sur elles, les plus absents d'abord. Même calcul dans l'app. */
export function lastSessions(history: CoachBoardDto["history"], size: number) {
  if (history.sessions.length <= size) return { sessions: history.sessions, players: history.players, average: history.average ?? 0 };
  const sessions = history.sessions.slice(-size);
  const players = history.players
    .map((p) => ({ ...p, marks: p.marks.slice(-size) }))
    .map((p) => ({ ...p, absent: p.marks.filter((m) => m === "ABSENT").length }))
    .sort((a, b) => b.absent - a.absent);
  return { sessions, players, average: Math.round((sessions.reduce((n, s) => n + s.present, 0) / size) * 10) / 10 };
}

/** Prénom seul ; avec l'initiale du nom si deux joueurs ont le même. */
export function shortNames(people: readonly { id: string; firstName: string; lastName: string }[]): Map<string, string> {
  const seen = new Map<string, number>();
  for (const p of people) seen.set(p.firstName, (seen.get(p.firstName) ?? 0) + 1);
  return new Map(people.map((p) => [p.id, seen.get(p.firstName)! > 1 && p.lastName ? `${p.firstName} ${p.lastName[0]}.` : p.firstName]));
}

/** « 8,6 ». */
export const decimal = (n: number) => String(n).replace(".", ",");
