/**
 * Sections d'administration à onglets : source unique des titres, descriptions
 * et onglets affichés par `AdminSection`, et des entrées de menu correspondantes
 * (`components/shell/nav.ts` : lien vers le premier onglet, active sur tous).
 * Chaque onglet est une page existante (`/c/{slug}/admin/{segment}`).
 */
interface AdminTabDefinition {
  key: string;
  label: string;
  /** Segment de route sous `/c/{slug}/admin/`. */
  segment: string;
}

interface AdminSectionDefinition {
  title: string;
  description: string;
  tabs: readonly AdminTabDefinition[];
}

export const ADMIN_SECTIONS = {
  suivi: {
    title: "Suivi",
    description: "Ce qui demande votre attention et l'état des échanges avec la FFBB et FBI",
    tabs: [
      { key: "issues", label: "Anomalies", segment: "issues" },
      // Statut OFFICIEL lu sur FBI, distinct des demandes internes (/c/{slug}/derogations).
      { key: "derogations", label: "Dérogations FBI", segment: "derogations" },
      { key: "sync", label: "Synchronisation", segment: "sync" },
      { key: "feuilles", label: "Feuilles à récupérer", segment: "feuilles" },
      { key: "stats", label: "Stats", segment: "stats" },
    ],
  },
  reglages: {
    title: "Réglages",
    description: "Tout ce qui se configure pour le club, au même endroit",
    tabs: [
      { key: "settings", label: "Club", segment: "settings" },
      { key: "teams", label: "Équipes", segment: "teams" },
      { key: "gymnases", label: "Gymnases", segment: "gymnases" },
      { key: "integrations", label: "Intégrations", segment: "integrations" },
    ],
  },
} as const satisfies Record<string, AdminSectionDefinition>;

export type AdminSectionKey = keyof typeof ADMIN_SECTIONS;

/** Clés d'onglet valides pour une section donnée. */
export type AdminTabKey<S extends AdminSectionKey> = (typeof ADMIN_SECTIONS)[S]["tabs"][number]["key"];
