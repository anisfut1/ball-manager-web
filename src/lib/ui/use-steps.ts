"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { useLatestRef } from "@/components/ui/useLatestRef";
import { rememberInUrl } from "./remember-in-url";

const read = (max: number, first: number) => Math.min(max, Math.max(1, Math.trunc(Number(new URLSearchParams(window.location.search).get("etape"))) || first));

/**
 * Parcours en plusieurs étapes sur téléphone, gardé dans l'adresse (`?etape=2`) : le retour du navigateur revient à
 * l'étape d'avant, au lieu de quitter la page. `allowed` : dernière étape ouvrable avec ce qui est saisi (un lien direct ne
 * saute rien). `first` : étape d'ouverture (2 quand la première est déjà répondue). Le titre reçoit le focus à chaque changement.
 */
export function useSteps(max: number, allowed: number, title: RefObject<HTMLElement | null>, first = 1) {
  const [asked, setAsked] = useState(first);
  const trail = useRef<number[]>([]);
  const moving = useRef(false);
  const step = Math.min(asked, allowed);
  const shown = useLatestRef(step);
  useEffect(() => {
    // Lue après le premier affichage : le serveur ne connaît que la première étape.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAsked(read(max, first));
    const onPop = () => {
      trail.current.pop();
      moving.current = read(max, first) !== shown.current;
      setAsked(read(max, first));
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [max, first, shown]);
  // Ce qui rendait l'étape possible a disparu : on y revient par un appui, jamais tout seul en complétant.
  useEffect(() => {
    if (asked <= allowed) return;
    rememberInUrl({ etape: allowed === first ? null : String(allowed) });
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAsked(allowed);
  }, [asked, allowed, first]);
  useEffect(() => {
    // Seulement après un vrai changement d'étape : sinon le focus quitterait le champ en pleine saisie.
    if (!moving.current) return;
    moving.current = false;
    title.current?.focus({ preventScroll: true });
    title.current?.scrollIntoView?.({ block: "center" });
  }, [step, title]);
  const go = useCallback(
    (next: number) => {
      if (next === step) return;
      trail.current.push(step);
      moving.current = true;
      rememberInUrl({ etape: next === first ? null : String(next) }, { push: true });
      setAsked(next);
    },
    [step, first],
  );
  /** Étape d'avant : par le retour du navigateur si c'est de là qu'on vient. */
  const back = useCallback(() => {
    const previous = Math.max(1, step - 1);
    if (trail.current.at(-1) === previous) return window.history.back();
    moving.current = true;
    rememberInUrl({ etape: previous === first ? null : String(previous) });
    setAsked(previous);
  }, [step, first]);
  /** Envoyé : on dépile les étapes, pour que le retour du navigateur ne rouvre pas le formulaire. À suivre d'un `replace`. */
  const rewind = useCallback(async () => {
    const count = trail.current.length;
    trail.current = [];
    if (count === 0) return;
    await new Promise<void>((resolve) => {
      window.addEventListener("popstate", () => resolve(), { once: true });
      // Le navigateur peut avoir moins d'entrées que prévu : on n'attend pas pour toujours.
      setTimeout(resolve, 400);
      window.history.go(-count);
    });
  }, []);
  return { step, go, back, rewind };
}
