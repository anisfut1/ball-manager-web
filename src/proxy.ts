import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { publicEnv } from "@/config/env.public";
import { cspReportOnly } from "@/config/flags";
import { buildCsp } from "@/config/security-headers";
import { PUBLIC_PATHS } from "@/config/site";

const CSP_HEADER = "Content-Security-Policy";
const CSP_REPORT_ONLY_HEADER = "Content-Security-Policy-Report-Only";

/**
 * Protège l'application par défaut : toute route est privée sauf celles
 * listées dans `PUBLIC_PATHS`. Ce choix (liste blanche courte plutôt que
 * liste noire des routes protégées) évite d'oublier de protéger un futur
 * module (matchs, dérogations, tables...) ajouté dans les phases suivantes.
 *
 * Rafraîchit aussi le cookie de session Supabase sur chaque requête, comme
 * recommandé par @supabase/ssr pour Next.js App Router.
 *
 * Pose la CSP avec un nonce neuf à chaque requête (voir security-headers.ts).
 *
 * Note : ce fichier suit la convention `proxy.ts` (anciennement
 * `middleware.ts`, renommée à partir de Next.js 16).
 */
export async function proxy(request: NextRequest) {
  const csp = buildCsp(newNonce(), {
    supabaseUrl: publicEnv.NEXT_PUBLIC_SUPABASE_URL,
    apiUrl: publicEnv.NEXT_PUBLIC_CLUB_MANAGER_API_URL,
    isDev: process.env.NODE_ENV === "development",
  });
  const cspHeader = cspReportOnly() ? CSP_REPORT_ONLY_HEADER : CSP_HEADER;
  // Next lit le nonce dans la REQUÊTE : ce que le visiteur aurait envoyé lui-même est d'abord effacé.
  for (const name of [CSP_HEADER, CSP_REPORT_ONLY_HEADER]) request.headers.delete(name);
  request.headers.set(cspHeader, csp);

  const pass = () => {
    const next = NextResponse.next({ request });
    next.headers.set(cspHeader, csp);
    return next;
  };
  let response = pass();

  const supabase = createServerClient(publicEnv.NEXT_PUBLIC_SUPABASE_URL, publicEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        // Refaite : la page doit lire la session renouvelée, pas la renouveler une seconde fois avec l'ancien jeton.
        response = pass();
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  // getClaims() : vérifie l'expiration et la signature du JWT (localement
  // avec des clés asymétriques ; sinon retombe sur getUser()) et rafraîchit
  // la session si besoin. Voir ADR-001.
  const { data } = await supabase.auth.getClaims();
  const user = data?.claims ?? null;

  // `/` à l'identique : dans PUBLIC_PATHS, comparé au début de l'adresse, il ouvrirait tout le site.
  const { pathname } = request.nextUrl;
  const isPublicPath = pathname === "/" || PUBLIC_PATHS.some((path) => pathname.startsWith(path));

  if (!user && !isPublicPath) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirectTo", pathname + request.nextUrl.search);
    return NextResponse.redirect(loginUrl);
  }

  return response;
}

const newNonce = (): string => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))));

export const config = {
  matcher: [
    /*
     * Toutes les routes sauf les assets statiques Next.js et les fichiers
     * publics (les endpoints internes vivent dans ball-manager-back).
     */
    "/((?!_next/static|_next/image|favicon.ico|sw\\.js$|offline\\.html$|manifest\\.webmanifest$|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
