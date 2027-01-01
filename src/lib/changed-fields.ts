/**
 * Seulement les champs changés depuis l'ouverture : un formulaire ouvert sur une fiche périmée ne remet jamais une ancienne
 * valeur (email remplacé, rôle retiré entre-temps).
 */
export function changedFields<T extends object>(before: T, after: T): Partial<T> {
  return Object.fromEntries(Object.entries(after).filter(([key, value]) => JSON.stringify(value) !== JSON.stringify(before[key as keyof T]))) as Partial<T>;
}
