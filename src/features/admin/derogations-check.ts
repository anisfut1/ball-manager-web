import type { CheckAllDerogationsResult } from "@/lib/api/integrations";

/** « 3 dérogations trouvées sur FBI, 2 rattachées à un match. » */
export function derogationsCheckSummary({ derogationsFound: found, matched }: CheckAllDerogationsResult): string {
  return `${found} dérogation${found > 1 ? "s" : ""} trouvée${found > 1 ? "s" : ""} sur FBI, ${matched} rattachée${matched > 1 ? "s" : ""} à un match.`;
}
