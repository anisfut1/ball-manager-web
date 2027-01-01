"use client";

import { createContext, useCallback, useContext, type ReactNode } from "react";

/** On vouvoie dans l'espace du club et la plateforme, on tutoie dans l'espace licencié (REGLES_UI.md §7). */
const FormalContext = createContext(false);

export function FormalTone({ children }: { children: ReactNode }) {
  return <FormalContext.Provider value={true}>{children}</FormalContext.Provider>;
}

export type Say = (tu: string, vous: string) => string;

/** Pour un écran partagé par les deux espaces : `say("Réessaie.", "Réessayez.")`. */
export function useSay(): Say {
  const formal = useContext(FormalContext);
  return useCallback((tu, vous) => (formal ? vous : tu), [formal]);
}
