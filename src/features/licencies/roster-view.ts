"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";

export type RosterFilter = "all" | "off" | "mail" | "team" | "coach" | "gone";

/** Ce que l'on regarde dans la liste des joueurs : gardé le temps de l'onglet, pour revenir d'une fiche au même endroit. */
interface RosterView {
  /** Équipes ouvertes (`teamId`, ou `NO_TEAM`) ; `null` : rien touché encore. */
  open: string[] | null;
  filter: RosterFilter;
  query: string;
}

const DEFAULT_VIEW: RosterView = { open: null, filter: "all", query: "" };
const storageKey = (clubSlug: string) => `bm_joueurs:${clubSlug}`;
const listeners = new Set<() => void>();
/** Repli seulement quand l'écriture est refusée (stockage bloqué ou plein). */
const memory = new Map<string, string>();

function read(clubSlug: string): string {
  try {
    return memory.get(clubSlug) ?? window.sessionStorage.getItem(storageKey(clubSlug)) ?? "";
  } catch {
    return "";
  }
}

function parse(raw: string): RosterView {
  if (!raw) return DEFAULT_VIEW;
  try {
    return { ...DEFAULT_VIEW, ...(JSON.parse(raw) as Partial<RosterView>) };
  } catch {
    return DEFAULT_VIEW;
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function useRosterView(clubSlug: string): [RosterView, (patch: Partial<RosterView>) => void] {
  const raw = useSyncExternalStore(subscribe, () => read(clubSlug), () => "");
  const view = useMemo(() => parse(raw), [raw]);
  const update = useCallback(
    (patch: Partial<RosterView>) => {
      const next = JSON.stringify({ ...parse(read(clubSlug)), ...patch });
      try {
        window.sessionStorage.setItem(storageKey(clubSlug), next);
      } catch {
        memory.set(clubSlug, next);
      }
      listeners.forEach((l) => l());
    },
    [clubSlug],
  );
  return [view, update];
}
