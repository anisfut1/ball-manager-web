import type { NextConfig } from "next";
import { IMAGE_CSP, IMAGE_PATHS, securityHeaders } from "./src/config/security-headers";

const nextConfig: NextConfig = {
  // Pas d'en-tête `X-Powered-By: Next.js` : inutile à divulguer (W2, docs/AUDIT_SECURITE_2026-11.md).
  poweredByHeader: false,

  // Navigation (retour du club, 2026-10-08 : « l'appli est lente pour passer
  // d'une page à l'autre ») : une page déjà vue reste dans le cache du
  // navigateur 30 s — revenir dessus est instantané. Chaque action qui
  // modifie des données appelle `router.refresh()`, qui vide ce cache.
  experimental: {
    staleTimes: { dynamic: 30 },
  },

  // App iOS : fichier AASA à l'URL exigée par Apple, sans redirection (réécriture interne).
  async rewrites() {
    return [{ source: "/.well-known/apple-app-site-association", destination: "/api/aasa" }];
  },

  // LOT-14 : en-têtes de sécurité fixes. La CSP des pages, elle, change à chaque requête : src/proxy.ts.
  async headers() {
    return [
      // PWA : le Service Worker et le manifeste ne doivent jamais rester en cache HTTP (sinon une mise à jour n'arrive pas).
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }, { key: "Service-Worker-Allowed", value: "/" }, { key: "Content-Type", value: "text/javascript; charset=utf-8" }] },
      { source: "/offline.html", headers: [{ key: "Cache-Control", value: "no-cache" }] },
      { source: IMAGE_PATHS, headers: [{ key: "Content-Security-Policy", value: IMAGE_CSP }] },
      { source: "/(.*)", headers: securityHeaders() },
    ];
  },
};

export default nextConfig;
