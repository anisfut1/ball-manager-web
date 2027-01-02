"use client";

import { useState } from "react";
import { publicTeamLife, type ConvocationResponseValue, type MatchAvailabilityValue, type TrainingResponseValue } from "@/lib/api/teamLife";
import { actionKey, type AnswerableAction } from "./action-status";
import type { ActionCenterState } from "./ActionCenter";
import type { LaundryDutyAction } from "./MatchActionCards";

/** Réponses de la famille, pour tous les endroits d'une page où une même action se montre. */
export interface Replies {
  valueOf: (action: AnswerableAction) => string | null;
  seen: (action: LaundryDutyAction) => boolean;
  busy: (action: AnswerableAction | LaundryDutyAction) => boolean;
  /** Réponse non partie : dite sous la ligne concernée, jusqu'au prochain essai (REGLES_UI.md §4). */
  failed: (action: AnswerableAction | LaundryDutyAction) => boolean;
  /** `false` : la réponse n'est pas partie. */
  respond: (action: AnswerableAction, value: string) => Promise<boolean>;
  markSeen: (action: LaundryDutyAction) => void;
}

/** Réponse optimiste, avec le lien de la personne concernée ; l'ancienne revient si l'envoi échoue. */
export function useReplies(clubSlug: string, { data, tokens, answers, setAnswer }: Pick<ActionCenterState, "data" | "tokens" | "answers" | "setAnswer">): Replies {
  const [saving, setSaving] = useState<Record<string, boolean>>({});
  const [failures, setFailures] = useState<Record<string, boolean>>({});

  const valueOf = (action: AnswerableAction) => {
    const key = actionKey(action);
    return key in answers ? answers[key]! : action.currentResponse;
  };

  async function send(action: AnswerableAction | LaundryDutyAction, value: string, previous: string | null, call: (token: string) => Promise<unknown>): Promise<boolean> {
    const key = actionKey(action);
    const person = data?.people.find((p) => p.licencieId === action.licencieId);
    const token = person ? tokens[person.tokenIndex] : undefined;
    if (!token || saving[key]) return true;
    setAnswer(key, value);
    setSaving((s) => ({ ...s, [key]: true }));
    setFailures((s) => ({ ...s, [key]: false }));
    try {
      await call(token);
      return true;
    } catch {
      setAnswer(key, previous);
      setFailures((s) => ({ ...s, [key]: true }));
      return false;
    } finally {
      setSaving((s) => ({ ...s, [key]: false }));
    }
  }

  return {
    valueOf,
    seen: (action) => action.seenAt !== null || Boolean(answers[actionKey(action)]),
    busy: (action) => saving[actionKey(action)] === true,
    failed: (action) => failures[actionKey(action)] === true,
    respond: (action, value) =>
      send(action, value, valueOf(action), (token) => {
        if (action.type === "TRAINING_RESPONSE") return publicTeamLife.respond(clubSlug, token, action.training.id, value as TrainingResponseValue);
        if (action.type === "MATCH_AVAILABILITY") return publicTeamLife.respondAvailability(clubSlug, token, action.match.id, value as MatchAvailabilityValue);
        return publicTeamLife.respondConvocation(clubSlug, token, action.match.id, value as Exclude<ConvocationResponseValue, "PENDING">);
      }),
    markSeen: (action) => void send(action, "SEEN", null, (token) => publicTeamLife.markLaundrySeen(clubSlug, token, action.match.id)),
  };
}
