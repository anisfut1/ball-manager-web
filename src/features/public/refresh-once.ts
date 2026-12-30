/** Au plus une page redemandée toutes les 5 s, quelle qu'en soit la raison : deux états qui ne s'accordent pas ne bouclent jamais. */
const PAUSE_MS = 5_000;
let last = -Infinity;

export function refreshOnce(refresh: () => void, now: number = Date.now()): void {
  if (now - last < PAUSE_MS) return;
  last = now;
  refresh();
}

/** Réservé aux tests. */
export function resetRefreshOnce(): void {
  last = -Infinity;
}
