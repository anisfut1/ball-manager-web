import { useState } from "react";

/** Dernière valeur enregistrée ici, tant que la page relue ne l'apporte pas : jamais l'ancienne juste après un envoi. */
export function useSaved<T>(read: T) {
  const [saved, setSaved] = useState<{ over: T; value: T } | null>(null);
  return [saved && saved.over === read ? saved.value : read, (value: T) => setSaved({ over: read, value })] as const;
}
