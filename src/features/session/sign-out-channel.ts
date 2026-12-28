/** Prévient les autres onglets de ce navigateur qu'on vient de se déconnecter. Aucune donnée : seulement l'onglet d'origine, pour qu'il s'ignore. */
const CHANNEL = "bm-sign-out";
const TAB = Math.random().toString(36).slice(2);

export function announceSignOut(): void {
  if (typeof BroadcastChannel === "undefined") return;
  const channel = new BroadcastChannel(CHANNEL);
  channel.postMessage(TAB);
  channel.close();
}

export function onSignOutElsewhere(listener: () => void): () => void {
  if (typeof BroadcastChannel === "undefined") return () => undefined;
  const channel = new BroadcastChannel(CHANNEL);
  channel.onmessage = (event: MessageEvent<unknown>) => {
    if (event.data !== TAB) listener();
  };
  return () => channel.close();
}
