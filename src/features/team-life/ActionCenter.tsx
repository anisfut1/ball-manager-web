"use client";

import { useCallback, useEffect, useState } from "react";
import { SectionHeader } from "@/components/ui/PageHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { publicTeamLife, type ActionCenterDto } from "@/lib/api/teamLife";
import { getDeviceTokens, removeDeviceTokens } from "@/lib/publicToken";
import { actionKey, byUrgency, type LocalAnswers } from "./action-status";
import { FamilyMatchBlock, type FamilyMatchAction } from "./MatchActionCards";
import { useReplies } from "./use-replies";

export interface ActionCenterState {
  data: ActionCenterDto | null;
  tokens: string[];
  /** Dernier chargement en échec (les données d'avant, s'il y en a, restent affichées). */
  failed: boolean;
  /** « Réessayer » en cours : l'erreur reste affichée jusqu'à la réponse. */
  retrying: boolean;
  /** Réponses données depuis le chargement : partagées avec les nombres des onglets de l'accueil. */
  answers: LocalAnswers;
  setAnswer: (key: string, value: string | null) => void;
  reload: () => void;
}

/**
 * Ce qui attend chaque personne de l'appareil (un lien par personne). Partagé
 * par les pastilles, le prochain match et « Mon planning » de l'accueil. Au changement de personne, les données restent affichées le
 * temps du nouveau chargement (les onglets ne disparaissent jamais).
 */
export function useActionCenter(clubSlug: string, activeToken: string): ActionCenterState {
  const [state, setState] = useState<{ data: ActionCenterDto | null; tokens: string[]; failed: boolean }>({ data: null, tokens: [], failed: false });
  const [answers, setAnswers] = useState<LocalAnswers>({});
  const [attempt, setAttempt] = useState(0);
  const [retrying, setRetrying] = useState(false);
  useEffect(() => {
    let cancelled = false;
    const deviceTokens = [...new Set([activeToken, ...getDeviceTokens(clubSlug)])];
    publicTeamLife
      .actionCenter(clubSlug, deviceTokens)
      .then((result) => {
        if (cancelled) return;
        // Liens révoqués : oubliés sur cet appareil, sans bloquer les autres.
        if (result.invalidTokenIndexes.length) removeDeviceTokens(clubSlug, result.invalidTokenIndexes.map((i) => deviceTokens[i]!).filter(Boolean));
        setState({ data: result, tokens: deviceTokens, failed: false });
        setAnswers({});
      })
      .catch(() => !cancelled && setState((s) => ({ ...s, failed: true })))
      .finally(() => !cancelled && setRetrying(false));
    return () => {
      cancelled = true;
    };
  }, [clubSlug, activeToken, attempt]);
  const setAnswer = useCallback((key: string, value: string | null) => setAnswers((a) => ({ ...a, [key]: value })), []);
  const reload = useCallback(() => {
    setRetrying(true);
    setAttempt((n) => n + 1);
  }, []);
  return { ...state, retrying, answers, setAnswer, reload };
}

/**
 * Fiche d'un match (lien de convocation, app iOS) : seulement ce que la
 * famille a à faire pour CE match, avec les mêmes blocs que l'accueil.
 */
export function ActionCenter({ clubSlug, timezone, matchId, ...center }: ActionCenterState & { clubSlug: string; timezone: string; matchId: string }) {
  const { data, failed } = center;
  const replies = useReplies(clubSlug, center);
  if (!data) {
    // Bloc secondaire : en panne, la fiche reste lisible sans lui.
    if (failed) return null;
    return (
      <section aria-label="Pour ce match" className="flex flex-col gap-3">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-36 w-full rounded-[var(--radius-xl)]" />
      </section>
    );
  }
  const actions = data.actions.filter((a): a is FamilyMatchAction => (a.type === "MATCH_AVAILABILITY" || a.type === "CONVOCATION_RESPONSE" || a.type === "LAUNDRY_DUTY") && a.match.id === matchId).sort(byUrgency);
  if (actions.length === 0) return null;
  return (
    <section id="convocation" aria-labelledby="todo-title" className="flex scroll-mt-24 flex-col gap-3">
      <SectionHeader id="todo-title" title="Pour ce match" description={data.people.length > 1 ? `Pour ${data.people.map((p) => p.firstName).join(", ")}.` : undefined} />
      <ul className="surface-card @container divide-y divide-border px-4 sm:px-5">
        {actions.map((a) => (
          <li key={actionKey(a)} className="py-4">
            <FamilyMatchBlock action={a} replies={replies} timezone={timezone} named={data.people.length > 1} />
          </li>
        ))}
      </ul>
    </section>
  );
}
