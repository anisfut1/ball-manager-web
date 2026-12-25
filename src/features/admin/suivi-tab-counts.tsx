import { SuiviCount } from "./SuiviCount";

/** Compteurs des onglets de « Suivi », à passer à `AdminSection`. */
export function suiviTabCounts(clubId: string) {
  return {
    issues: <SuiviCount clubId={clubId} of="issues" />,
    derogations: <SuiviCount clubId={clubId} of="derogations" />,
    sync: <SuiviCount clubId={clubId} of="services" />,
  };
}
