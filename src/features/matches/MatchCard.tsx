export interface MatchCardClub {
  name: string;
  logoUrl: string | null;
  /**
   * Badges de dérogation : réservés aux admins (club_admin / platform_admin) —
   * retour du club, 2026-10-01 : « tout ce qui est dérogation ça doit pas être
   * visible au public, seulement aux admin et admin du club ». Absent = masqué.
   */
  showDerogation?: boolean;
}

/** Case de feuille de marque : V, D ou N, avec le mot complet pour les lecteurs d'écran. */
export function OutcomeBox({ outcome }: { outcome: "win" | "loss" | "draw" | string }) {
  const word = outcome === "win" ? "Victoire" : outcome === "loss" ? "Défaite" : "Nul";
  return (
    <span className="sheet-box" data-shape="dot" data-tone={outcome === "win" ? "success" : outcome === "loss" ? "danger" : undefined} title={word}>
      <span aria-hidden>{word[0]}</span>
      <span className="sr-only">{word}</span>
    </span>
  );
}
