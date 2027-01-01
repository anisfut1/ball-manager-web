import { useSyncExternalStore } from "react";
import { timezoneCity } from "@/features/admin/timezones";

const never = () => () => {};

/** « Heure de La Réunion » : seulement quand l'appareil n'est pas à l'heure du club, sinon rien à préciser. */
export function useClubTimeHint(timezone: string): string | undefined {
  const device = useSyncExternalStore(never, () => Intl.DateTimeFormat().resolvedOptions().timeZone, () => timezone);
  return device === timezone ? undefined : `Heure de ${timezoneCity(timezone)}`;
}
