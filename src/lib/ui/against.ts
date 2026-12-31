import { displayName } from "./display-name";

/** « contre Étoile du Port », ou « à Étoile du Port » quand on se déplace (REGLES_UI.md §7). */
export function against(isHome: boolean | null | undefined, opponentName: string | null, unknown = "adversaire à confirmer"): string {
  const name = displayName(opponentName);
  return name ? `${isHome === false ? "à" : "contre"} ${name}` : `contre ${unknown}`;
}
