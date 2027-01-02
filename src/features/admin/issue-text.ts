import type { IssueDto } from "@/lib/api/issues";
import { displayName } from "@/lib/ui/display-name";

const words = (text: string) => text.replace(/ · /g, ", ");

/**
 * Mêmes mots que l'application.
 * Titre et précision d'une anomalie. L'API écrit déjà tout ; deux cas seulement se disent mieux autrement : deux matchs au
 * même endroit (le nom du gymnase, souvent en capitales, passe dessous) et un écart avec FBI (ce qui diffère d'abord).
 */
export function issueText(issue: Pick<IssueDto, "type" | "title" | "context" | "relatedMatches">): { title: string; detail: string } {
  const related = issue.relatedMatches;
  if (issue.type === "venue_time_conflict" && related.length > 1) {
    const [day, ...rest] = issue.context.split(" · ");
    return { title: `${related.length === 2 ? "Deux" : related.length} matchs dans la même salle`, detail: [day, displayName(related[0]?.venueLabel), ...rest].filter(Boolean).join(", ") };
  }
  if (issue.type === "fbi_schedule_mismatch") return { title: /\d{1,2}:\d{2} sur /.test(issue.title) ? "Horaire différent" : "Salle différente", detail: `${issue.title}. ${words(issue.context)}` };
  return { title: issue.title, detail: words(issue.context) };
}
