import { unstable_rethrow } from "next/navigation";

/**
 * Une partie de page : si elle ne se lit pas, elle seule le dit, le reste s'affiche (REGLES_UI.md §5). `null` : panne.
 * Une redirection (session expirée) n'est jamais avalée.
 */
export async function part<T>(promise: Promise<T>): Promise<T | null> {
  try {
    return await promise;
  } catch (error) {
    unstable_rethrow(error);
    return null;
  }
}
