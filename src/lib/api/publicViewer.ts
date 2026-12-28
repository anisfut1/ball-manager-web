import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { openAccount, ACCOUNT_COOKIE } from "@/lib/account/seal";
import { isSessionLive, SESSION_COOKIE, sessionEpoch, sessionSecret } from "@/lib/public-session/policy";
import { openSession } from "@/lib/public-session/seal";
import { getServerAccessToken } from "./auth.server";
import { PUBLIC_TOKEN_HEADER } from "./publicTokenTransport";
import { apiFetch } from "./client";
import { VISITOR, type PublicViewer } from "./publicViewerState";
import { viewerInit, type PublicViewerProof } from "./publicViewerProof";

/** Marge identique à `compte/session/route.ts` : un jeton qui expire dans la minute est considéré expiré. */
const EXPIRY_MARGIN_MS = 60_000;

const proofOf = (accessToken: string | null, headers: Record<string, string>): PublicViewerProof => ({ accessToken, headers, present: Boolean(accessToken) || Object.keys(headers).length > 0 });

interface Credentials {
  /** Session de l'espace club. */
  clubToken: string | null;
  /** Compte de l'espace licencié, encore valide. */
  accountToken: string | null;
  /** Compte présent mais jeton périmé : seul le navigateur peut le renouveler. */
  accountExpired: boolean;
  headers: Record<string, string>;
}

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
const readCredentials = cache(async (clubSlug: string): Promise<Credentials> => {
  const secret = sessionSecret();
  const [jar, clubToken] = await Promise.all([cookies(), getServerAccessToken()]);
  const account = secret ? openAccount(jar.get(ACCOUNT_COOKIE)?.value, secret, sessionEpoch()) : null;
  const accountLive = account !== null && new Date(account.expiresAt).getTime() - Date.now() > EXPIRY_MARGIN_MS;

  const headers: Record<string, string> = {};
  if (secret) {
    const session = openSession(jar.get(SESSION_COOKIE)?.value, secret);
    const token = session && isSessionLive(session, clubSlug, sessionEpoch(), Date.now()) ? session.tokens[0] : undefined;
    if (token) headers[PUBLIC_TOKEN_HEADER] = token;
  }
  return { clubToken: clubToken ?? null, accountToken: accountLive ? account.accessToken : null, accountExpired: account !== null && !accountLive, headers };
});

export interface PublicVisit {
  /** Preuve à envoyer pour lire les données de la page. */
  proof: PublicViewerProof;
  /** État de connexion décidé par l'API avec CETTE preuve ; `null` : inconnu (API en panne, ou compte à renouveler par le navigateur). */
  viewer: PublicViewer | null;
}

/**
 * Qui regarde, pour l'en-tête ET les pages : la décision est celle de l'API
 * (`isMember`), jamais déduite ici, pour que l'en-tête ne contredise pas ce que
 * la page montre. Une lecture par requête.
 *
 * Deux comptes différents ouverts (espace club et espace licencié) : celui qui
 * est membre de CE club l'emporte.
 */
export const getPublicVisit = cache(async (clubSlug: string): Promise<PublicVisit> => {
  const { clubToken, accountToken, accountExpired, headers } = await readCredentials(clubSlug);
  const read = async (accessToken: string | null): Promise<PublicVisit> => {
    const proof = proofOf(accessToken, headers);
    if (!proof.present) return { proof, viewer: accountExpired ? null : VISITOR };
    const viewer = await apiFetch<PublicViewer>(`/v1/public/clubs/${encodeURIComponent(clubSlug)}/viewer`, viewerInit(proof)).catch(() => null);
    // L'espace club ne s'ouvre qu'avec SA session.
    return { proof, viewer: viewer && { ...viewer, clubAccess: viewer.clubAccess && accessToken === clubToken } };
  };

  const visit = await read(clubToken ?? accountToken);
  if (!clubToken || !accountToken || visit.viewer?.isMember) return visit;
  const other = await read(accountToken);
  return other.viewer?.isMember ? other : visit;
});
