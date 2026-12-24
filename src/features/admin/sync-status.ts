/** Libellés des statuts de synchronisation renvoyés par l'API (onglet Synchronisation, Intégrations). */
export const SYNC_STATUS_LABELS = {
  running: "En cours",
  success: "Réussie",
  partial: "Partielle",
  error: "Erreur",
} as const;

/** Libellé d'un statut ; un statut inconnu reste affiché tel quel. */
export function syncStatusLabel(status: string): string {
  return Object.hasOwn(SYNC_STATUS_LABELS, status) ? SYNC_STATUS_LABELS[status as keyof typeof SYNC_STATUS_LABELS] : status;
}
