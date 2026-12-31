/** Vue et filtres gardés dans l'adresse : partageables, et retrouvés en revenant. `push` : le retour du navigateur ferme. */
export function rememberInUrl(changes: Record<string, string | null>, { push = false } = {}): void {
  const params = new URLSearchParams(window.location.search);
  for (const [key, value] of Object.entries(changes)) {
    if (value) params.set(key, value);
    else params.delete(key);
  }
  const query = params.toString();
  window.history[push ? "pushState" : "replaceState"](null, "", `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`);
}
