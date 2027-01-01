const FRANCE = ["Europe/Paris", "America/Martinique", "America/Guadeloupe", "America/Cayenne", "America/Miquelon", "Indian/Reunion", "Indian/Mayotte", "Pacific/Noumea", "Pacific/Tahiti", "Pacific/Wallis"];

const NAMES: Record<string, string> = { "America/Cayenne": "Guyane", "Indian/Reunion": "La Réunion", "Pacific/Noumea": "Nouvelle-Calédonie", "America/Miquelon": "Saint-Pierre-et-Miquelon", "Pacific/Wallis": "Wallis-et-Futuna" };

/** « Europe/Paris » : « Paris ». */
export const timezoneCity = (zone: string): string => NAMES[zone] ?? zone.split("/").at(-1)!.replaceAll("_", " ");

/** Les fuseaux français d'abord, tous les autres ensuite ; celui du club y est toujours. */
export function timezoneGroups(current: string): { label: string; zones: string[] }[] {
  const all = new Set([...Intl.supportedValuesOf("timeZone"), current]);
  return [
    { label: "France", zones: FRANCE },
    { label: "Autres fuseaux", zones: [...all].filter((zone) => !FRANCE.includes(zone)).sort() },
  ];
}
