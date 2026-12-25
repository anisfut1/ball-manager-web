import { cache, Suspense } from "react";
import { unstable_rethrow } from "next/navigation";
import { countServicesToCheck, listDerogationsToAnswer, listIssuesToHandle } from "./suivi";

const COUNTERS = {
  issues: async (clubId: string) => (await listIssuesToHandle(clubId)).length,
  derogations: async (clubId: string) => (await listDerogationsToAnswer(clubId)).length,
  services: countServicesToCheck,
  total: async (clubId: string) => {
    const [issues, derogations, services] = await Promise.all([listIssuesToHandle(clubId), listDerogationsToAnswer(clubId), countServicesToCheck(clubId)]);
    return issues.length + derogations.length + services;
  },
};

/** Identifiant de la requête serveur courante. */
const requestKey = cache(() => crypto.randomUUID());

interface SuiviCountProps {
  clubId: string;
  of: keyof typeof COUNTERS;
}

/**
 * Compteur de « Suivi », chargé sans retarder l'affichage de la page.
 * `total` est la pastille du menu, les autres le chiffre d'un onglet.
 *
 * `key` par requête : après un `router.refresh()`, React attendrait sinon le
 * compteur avant d'afficher la page à jour (il garde un `<Suspense>` déjà révélé).
 */
export function SuiviCount(props: SuiviCountProps) {
  return (
    <Suspense key={requestKey()} fallback={null}>
      <SuiviCountValue {...props} />
    </Suspense>
  );
}

/** Rien à zéro, ni si l'API échoue : un total partiel tromperait. */
export async function SuiviCountValue({ clubId, of }: SuiviCountProps) {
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
