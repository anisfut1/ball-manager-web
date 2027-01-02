import type { MatchTeamLifeDto } from "@/lib/api/teamLife";
import { displayName } from "@/lib/ui/display-name";
import { dateKeyOf, longDay, timeOf } from "./labels";

/** Ce qui a changé depuis l'envoi, avec l'ancien : « 16:30 au lieu de 15:00 ». Même texte dans l'app. `null` si rien n'a changé. */
export function matchChangeText({ matchChanges, sent }: Pick<NonNullable<MatchTeamLifeDto["convocation"]>, "matchChanges" | "sent">, match: Pick<MatchTeamLifeDto["match"], "startsAt" | "venueName" | "status">, timezone: string): { title: string; detail: string } | null {
  // L'API signale tout statut autre que « prévu » : un match joué ou perdu par forfait n'a rien à mettre à jour.
  if (matchChanges.length === 0 || match.status === "played" || match.status === "forfeit") return null;
  const before = sent?.matchSnapshot;
  const sameDay = Boolean(before?.startsAt && match.startsAt && dateKeyOf(before.startsAt, timezone) === dateKeyOf(match.startsAt, timezone));
  const at = (iso: string) => (sameDay ? timeOf(iso, timezone) : `${longDay(iso, timezone).toLowerCase()} à ${timeOf(iso, timezone)}`);
  const text = matchChanges
    .map((change) => {
      if (change === "DATE") return !match.startsAt ? "la date n'est plus connue" : before?.startsAt ? `${at(match.startsAt)} au lieu de ${at(before.startsAt)}` : `maintenant ${at(match.startsAt)}`;
      if (change === "VENUE") return `${match.venueName ? displayName(match.venueName) : "lieu à confirmer"}${before?.venueName ? ` au lieu de ${displayName(before.venueName)}` : ""}`;
      return "le match est annulé ou reporté";
    })
    .join(", ");
  const title = matchChanges.length > 1 ? "Le match a changé" : matchChanges[0] === "VENUE" ? "Le match a changé de salle" : matchChanges[0] === "STATUS" ? "Le match n'est plus prévu" : sameDay ? "Le match a changé d'heure" : "Le match a changé de date";
  return { title, detail: `${text.charAt(0).toUpperCase()}${text.slice(1)}` };
}
