import { Suspense } from "react";
import { SuiviCount } from "./SuiviCount";

/** Compteurs des onglets de « Suivi », à passer à `AdminSection`. */
export function suiviTabCounts(clubId: string) {
  return {
    issues: (
      <Suspense fallback={null}>
        <SuiviCount clubId={clubId} of="issues" />
      </Suspense>
    ),
    derogations: (
      <Suspense fallback={null}>
        <SuiviCount clubId={clubId} of="derogations" />
      </Suspense>
    ),
  };
}
