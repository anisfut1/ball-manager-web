import "server-only";
import { cookies } from "next/headers";
import { openAccount, ACCOUNT_COOKIE } from "@/lib/account/seal";
import { isSessionLive, SESSION_COOKIE, sessionEpoch, sessionSecret } from "@/lib/public-session/policy";
import { openSession } from "@/lib/public-session/seal";
import { getServerAccessToken } from "./auth.server";
import { PUBLIC_TOKEN_HEADER } from "./publicTokenTransport";
import type { PublicViewerProof } from "./publicViewerProof";

/** Marge identique à `compte/session/route.ts` : un jeton qui expire dans la minute est considéré expiré. */
const EXPIRY_MARGIN_MS = 60_000;

/**
 * Preuves du visiteur lisibles côté serveur, pour les pages publiques qui
 * réduisent les données des visiteurs non connectés (ball-manager-back,
 * `isClubViewer`). On envoie TOUTES les preuves disponibles :
 *  - un seul `Authorization` : session Supabase (compte ou admin) en priorité,
 *    sinon jeton d'accès du compte (`bm_account`) encore valide — un jeton
 *    périmé ne peut pas être rafraîchi ici (cookie non réinscriptible) ;
 *  - `X-Personal-Link-Token` : jeton actif de `bm_session`, uniquement s'il
 *    appartient à CE club (jamais d'envoi à un autre club).
 * Sans preuve, l'appel reste anonyme. Jamais de `X-BM-As`.
 */
export async function getPublicViewerProof(clubSlug: string): Promise<PublicViewerProof> {
  const secret = sessionSecret();
  const jar = await cookies();

  let accessToken = await getServerAccessToken();
  if (!accessToken && secret) {
    const account = openAccount(jar.get(ACCOUNT_COOKIE)?.value, secret, sessionEpoch());
    if (account && new Date(account.expiresAt).getTime() - Date.now() > EXPIRY_MARGIN_MS) accessToken = account.accessToken;
  }

  const headers: Record<string, string> = {};
  if (secret) {
    const session = openSession(jar.get(SESSION_COOKIE)?.value, secret);
    const token = session && isSessionLive(session, clubSlug, sessionEpoch(), Date.now()) ? session.tokens[0] : undefined;
    if (token) headers[PUBLIC_TOKEN_HEADER] = token;
  }

  return { accessToken: accessToken ?? null, headers, present: Boolean(accessToken) || Object.keys(headers).length > 0 };
}
