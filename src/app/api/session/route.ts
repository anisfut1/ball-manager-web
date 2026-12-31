import { NextResponse, type NextRequest } from "next/server";
import { readServerAuth } from "@/lib/api/auth.server";
import { signOut } from "@/lib/auth/service";
import { isSameOriginRequest } from "@/lib/public-session/policy";
import { createServerSupabaseClient } from "@/lib/supabase/server";

/**
 * Session de l'espace club, pour le code de la page (`/api/session`). Hors des pages privées : une session déjà fermée
 * ailleurs doit pouvoir être effacée ici, alors que `src/proxy.ts` refuserait l'appel.
 *
 * - GET    : jeton d'accès (une heure au plus). Jamais le jeton de rafraîchissement : `src/proxy.ts`, passé juste avant,
 *            est seul à renouveler la session. 401 sans session, 503 si Supabase ne répond pas.
 * - DELETE : ferme la session de ce navigateur et efface ses cookies.
 */
const HEADERS = { "Cache-Control": "private, no-store", Vary: "Cookie" };
const json = (body: unknown, status: number) => NextResponse.json(body, { status, headers: HEADERS });

export async function GET(request: NextRequest): Promise<NextResponse> {
  if (!isSameOriginRequest(request.headers, request.url)) return json({ error: "FORBIDDEN" }, 403);
  const { auth, unavailable } = await readServerAuth();
  if (unavailable) return json({ error: "UNAVAILABLE" }, 503);
  return auth ? json({ accessToken: auth.accessToken }, 200) : json({ error: "NO_SESSION" }, 401);
}

export async function DELETE(request: NextRequest): Promise<NextResponse> {
  if (!isSameOriginRequest(request.headers, request.url)) return json({ error: "FORBIDDEN" }, 403);
  await signOut(await createServerSupabaseClient());
  return new NextResponse(null, { status: 204, headers: HEADERS });
}
