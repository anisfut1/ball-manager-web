import { SuiviCount } from "./SuiviCount";

/** Compteurs des onglets de « Suivi », à passer à `AdminSection`. */
export function suiviTabCounts(clubId: string) {
  return {
    issues: <SuiviCount clubId={clubId} of="issues" />,
    derogations: <SuiviCount clubId={clubId} of="derogations" />,
    feuilles: <SuiviCount clubId={clubId} of="sheets" />,
  };
}

/** Compteurs des onglets de « Réglages ». */
export function settingsTabCounts(clubId: string) {
  return { integrations: <SuiviCount clubId={clubId} of="services" /> };
}
