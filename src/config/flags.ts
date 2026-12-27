import "server-only";

/**
 * Réglages d'exploitation et feature flags de la migration (docs/migration/03-plan-migration.md).
 * Lus côté SERVEUR uniquement (variable sans préfixe NEXT_PUBLIC_ : un flag
 * n'est jamais exposé au navigateur). Défaut : l'ancien comportement pour une
 * migration, le plus sûr pour une protection.
 */
function enabled(name: string): boolean {
  return process.env[name] === "1";
}

/** Marche arrière de la CSP : « 1 » = les scripts étrangers sont signalés dans la console, plus bloqués. */
export function cspReportOnly(): boolean {
  return enabled("CSP_REPORT_ONLY");
}

/** LOT-06 : filtres de la liste des matchs (équipe, domicile/extérieur, période) appliqués par l'API. */
export function matchesServerFiltersEnabled(): boolean {
  return enabled("FF_MATCHES_SERVER_FILTERS");
}
