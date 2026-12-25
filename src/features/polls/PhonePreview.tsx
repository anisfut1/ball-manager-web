import type { PollAnswerType } from "@/lib/api/polls";
import { StatusBadge } from "@/components/ui/Badge";
import { Circle, Square } from "lucide-react";
import { pollHeading } from "./format";

/** Texte exact de la notification : jamais la question (écran verrouillé). */
export const NOTIFICATION_TITLE = "Sondage du club";
export const NOTIFICATION_BODY = "Le club te pose une question, réponds dans l'app.";

/** Sondage d'équipe (envoyé par un coach) : texte exact de la notification. */
export const TEAM_NOTIFICATION_TITLE = "Sondage de l'équipe";
export const TEAM_NOTIFICATION_BODY = "Ton coach te pose une question, réponds dans l'app.";

/** Aperçu de ce que reçoit un licencié : la notification, puis l'écran de réponse. `teamLabel` : sondage d'équipe, écrit par un coach (tutoiement). */
export function PhonePreview({ title, question, answerType, options, closesLabel, teamLabel }: { title: string; question: string; answerType: PollAnswerType; options: readonly string[]; closesLabel: string | null; teamLabel?: string }) {
  const team = teamLabel !== undefined;
  const choices = options.map((o) => o.trim()).filter(Boolean);
  return (
    <section aria-label="Aperçu sur le téléphone" className="board flex flex-col gap-4 p-4">
      <p className="board-dim text-[13px]">Aperçu sur le téléphone</p>
      <div data-testid="notification" className="board-cell flex flex-col gap-0.5 px-3.5 py-3">
        <p className="text-sm font-medium">{team ? TEAM_NOTIFICATION_TITLE : NOTIFICATION_TITLE}</p>
        <p className="board-muted text-[13px]">{team ? TEAM_NOTIFICATION_BODY : NOTIFICATION_BODY}</p>
      </div>
      <div data-testid="answer-screen" className="flex flex-col gap-3 rounded-[var(--radius-lg)] bg-surface-raised p-4 text-foreground">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <StatusBadge tone="info" size="sm">{team ? teamLabel || "Ton équipe" : "Vie du club"}</StatusBadge>
          {closesLabel ? <span className="type-meta">Jusqu&apos;au {closesLabel}</span> : null}
        </div>
        {(() => {
          const { heading, sub } = pollHeading({ title, question: question.trim() || (team ? "Ta question" : "Votre question") });
          return (
            <div className="flex flex-col gap-0.5">
              <p className="type-card text-reflow">{heading}</p>
              {sub ? <p className="text-reflow text-sm text-muted">{sub}</p> : null}
            </div>
          );
        })()}
        {answerType === "text" ? (
          <div aria-hidden className="min-h-20 rounded-[var(--radius-sm)] border border-border-strong bg-surface px-3 py-2 text-[13px] text-subtle">{team ? "Ta réponse" : "Votre réponse"}</div>
        ) : (
          <ul className="flex flex-col gap-2">
            {(choices.length ? choices : ["Choix 1", "Choix 2"]).map((label, i) => (
              <li key={`${label}-${i}`} className="flex items-center gap-2.5 rounded-[var(--radius-sm)] border border-border px-3 py-2.5 text-sm">
                {answerType === "multiple" ? <Square aria-hidden strokeWidth={1.5} className="size-4 shrink-0 text-subtle" /> : <Circle aria-hidden strokeWidth={1.5} className="size-4 shrink-0 text-subtle" />}
                <span className="text-reflow">{label}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
