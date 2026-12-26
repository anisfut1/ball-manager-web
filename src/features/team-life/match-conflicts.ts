import type { ActionCenterDto, MatchTeamLifeDto } from "@/lib/api/teamLife";
import { timeOf } from "./labels";

/** Deux matchs en même temps pour une même personne : l'API les trouve (moins de 2 h d'écart), l'écran prévient sans bloquer. */
export type MatchConflict = MatchTeamLifeDto["conflicts"][number];
export type PersonMatchConflict = ActionCenterDto["matchConflicts"][number];
export type MatchAnswer = Extract<ActionCenterDto["actions"][number], { type: "MATCH_AVAILABILITY" | "CONVOCATION_RESPONSE" }>;

/** « Convoqué en U18 (F) à 14:30 », « Joue avec U18 (F) à 14:30 », « Coache U11 à 14:00 ». */
export function conflictText({ other }: Pick<MatchConflict, "other">, timezone: string): string {
  const what = other.relation === "COACH" ? `Coache ${other.teamName}` : other.convoked ? `Convoqué·e en ${other.teamName}` : `Joue avec ${other.teamName}`;
  return `${what} à ${timeOf(other.startsAt, timezone)}`;
}

/** Une ligne par personne, même prise par plusieurs autres matchs. */
export function conflictsByPerson(conflicts: readonly MatchConflict[], timezone: string): { licencieId: string; firstName: string; lastName: string; coach: boolean; involved: boolean; text: string }[] {
  return [...new Set(conflicts.map((c) => c.licencieId))].map((id) => {
    const mine = conflicts.filter((c) => c.licencieId === id);
    const { firstName, lastName, relation, involved } = mine[0]!;
    return { licencieId: id, firstName, lastName, coach: relation === "COACH", involved, text: mine.map((c) => conflictText(c, timezone)).join(", ") };
  });
}

/**
 * Conflits encore à régler : dès que la personne se dit indisponible ou refuse l'un des deux matchs, l'alerte disparaît,
 * sans attendre le prochain chargement. `valueOf` : réponse affichée d'une action (celle donnée à l'instant comprise).
 */
export function openConflicts(conflicts: readonly PersonMatchConflict[], actions: ActionCenterDto["actions"], valueOf: (action: MatchAnswer) => string | null): PersonMatchConflict[] {
  const refused = new Set(
    actions.flatMap((a) => {
      if (a.type !== "MATCH_AVAILABILITY" && a.type !== "CONVOCATION_RESPONSE") return [];
      const value = valueOf(a);
      return value === "UNAVAILABLE" || value === "DECLINED" ? [`${a.licencieId}:${a.match.id}`] : [];
    }),
  );
  return conflicts.filter((c) => !c.matches.some((m) => refused.has(`${c.licencieId}:${m.id}`)));
}
