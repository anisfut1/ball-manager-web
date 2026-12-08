import { useEffect, useRef, type RefObject } from "react";

/**
 * Garde la dernière valeur reçue dans une ref, mise à jour après chaque rendu
 * (jamais pendant le rendu). Permet à un effet de lire le dernier callback
 * sans en dépendre : un `onClose` en ligne est recréé à chaque rendu et
 * ré-exécuterait l'effet — donc ses nettoyages, dont la restauration du focus.
 */
export function useLatestRef<T>(value: T): RefObject<T> {
  const ref = useRef(value);
  useEffect(() => {
    ref.current = value;
  });
  return ref;
}
