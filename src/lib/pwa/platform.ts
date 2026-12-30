/** Système du visiteur, d'après l'user-agent : un simple indice, donc « other » (ordinateur) dans le doute. iPadOS se présente comme un Mac. */
export type VisitorOs = "ios" | "android" | "other";

export function visitorOs(userAgent: string): VisitorOs {
  if (/iPhone|iPad|iPod/i.test(userAgent)) return "ios";
  return /Android/i.test(userAgent) ? "android" : "other";
}

/** Site ouvert comme une application, depuis l'écran d'accueil (navigateur seulement). */
export function isStandalone(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean };
  return nav.standalone === true || window.matchMedia("(display-mode: standalone)").matches || window.matchMedia("(display-mode: fullscreen)").matches;
}
