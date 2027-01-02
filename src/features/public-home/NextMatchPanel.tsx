import { actionKey, byUrgency } from "@/features/team-life/action-status";
import { CoachMatchBlock, DutyBlock, FamilyMatchBlock } from "@/features/team-life/MatchActionCards";
import type { Replies } from "@/features/team-life/use-replies";
import type { HomeEntry } from "./home-entries";

/** Sous la photo du prochain match : ce qu'il attend de la personne. Le parent ne le pose que s'il y a quelque chose à dire. */
export function NextMatchPanel({ entry, replies, timezone, base }: { entry: HomeEntry; replies: Replies; timezone: string; base: string }) {
  const coached = entry.actions.filter((a) => a.type === "COACH_MATCH").length;
  const confirming = entry.actions.some((a) => a.type === "CONVOCATION_RESPONSE" && !a.matchClosed && (replies.valueOf(a) ?? "PENDING") === "PENDING");
  return (
    <div className="divide-y divide-border px-4 sm:px-5">
      {[...entry.actions].sort(byUrgency).map((a) =>
        a.type === "TRAINING_RESPONSE" || a.type === "COACH_TRAINING_SUMMARY" ? null : (
          <div key={actionKey(a)} className="py-3.5">
            {a.type === "COACH_MATCH" ? <CoachMatchBlock action={a} base={base} named={coached > 1} strong={!confirming} /> : <FamilyMatchBlock action={a} replies={replies} timezone={timezone} />}
          </div>
        ),
      )}
      {entry.duties.length ? (
        <div className="py-3.5">
          <DutyBlock duties={entry.duties} base={base} />
        </div>
      ) : null}
    </div>
  );
}
