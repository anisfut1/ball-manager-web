/** Origine fictive : sert seulement à vérifier qu'un chemin, lu comme le ferait un navigateur, reste sur le site. */
const HERE = "http://site.invalid";

/** Caractère de contrôle, espace ou barre inverse : le navigateur les efface ou les change en « / » (`/<tab>/hôte` devient `//hôte`). */
function hasDeceptiveCharacter(value: string): boolean {
  return [...value].some((char) => char <= " " || char === "\\" || char === "\u007f");
}

/**
 * Destination interne reçue dans une adresse (`?redirectTo=` posé par le proxy, `?next=` des emails) : un chemin du
 * site uniquement. Tout le reste (URL absolue, `//hôte`, `/\hôte`, `/<tab>/hôte`) → `/`, pour ne jamais renvoyer
 * vers un autre site.
 */
export function safeRedirectPath(value: unknown): string {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || hasDeceptiveCharacter(value)) return "/";
  try {
    const { origin, pathname } = new URL(value, HERE);
    // `/.//hôte` devient `//hôte` une fois le chemin simplifié.
    return origin === HERE && !pathname.startsWith("//") ? value : "/";
  } catch {
    return "/";
  }
}
