import { unstable_rethrow } from "next/navigation";
import { listDerogationsToAnswer, listIssuesToHandle } from "./suivi";

const COUNTERS = {
  issues: async (clubId: string) => (await listIssuesToHandle(clubId)).length,
  derogations: async (clubId: string) => (await listDerogationsToAnswer(clubId)).length,
  total: async (clubId: string) => {
    const [issues, derogations] = await Promise.all([listIssuesToHandle(clubId), listDerogationsToAnswer(clubId)]);
    return issues.length + derogations.length;
  },
};

/**
 * Compteur de « Suivi », à placer sous `<Suspense fallback={null}>` pour ne
 * jamais retarder la page. Rien à zéro, ni si l'API échoue : un total partiel
 * tromperait. `total` est la pastille du menu, les autres le chiffre d'un onglet.
 */
export async function SuiviCount({ clubId, of }: { clubId: string; of: keyof typeof COUNTERS }) {
  const count = await COUNTERS[of](clubId).catch((error: unknown) => {
    unstable_rethrow(error); // redirection /login sur 401 : ne jamais l'avaler
    return 0;
  });
  if (count === 0) return null;
  if (of !== "total") return <>{count}</>;
  return (
    <span className="type-numeric inline-flex h-5 min-w-5 items-center justify-center rounded-full border border-border-strong bg-surface-raised px-1.5 text-xs font-medium text-foreground">
      {count}
      <span className="sr-only"> à traiter</span>
    </span>
  );
}
