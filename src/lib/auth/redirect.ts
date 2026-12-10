/**
 * Destination après connexion (`?redirectTo=` posé par le proxy) : un chemin
 * du site uniquement. Tout le reste (URL absolue, `//hôte`, `/\hôte`) → `/`,
 * pour ne jamais renvoyer vers un autre site.
 */
export function safeRedirectPath(value: unknown): string {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\") || /[\r\n]/.test(value)) return "/";
  return value;
}
