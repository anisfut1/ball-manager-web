/**
 * Sections d'administration à onglets : source unique des titres, descriptions
 * et onglets affichés par `AdminSection`, et des entrées de menu correspondantes
 * (`components/shell/nav.ts` : lien vers le premier onglet, active sur tous).
 * Chaque onglet est une page existante (`/c/{slug}/admin/{segment}`).
 */
interface AdminTabDefinition {
  key: string;
  label: string;
  /** Titre de la page, quand le mot de l'onglet ne suffit pas. */
  heading?: string;
  /** Segment de route sous `/c/{slug}/admin/`. */
  segment: string;
}

interface AdminSectionDefinition {
  title: string;
  tabs: readonly AdminTabDefinition[];
}

export const ADMIN_SECTIONS = {
  suivi: {
    title: "Suivi",
    tabs: [
      { key: "issues", label: "Anomalies", segment: "issues" },
      // Statut OFFICIEL lu sur FBI, distinct des demandes internes (/c/{slug}/derogations).
      { key: "derogations", label: "Dérogations", heading: "Dérogations FBI", segment: "derogations" },
      // Feuilles à récupérer, à vérifier, et toutes (ancienne page « Stats », qui y mène).
      { key: "feuilles", label: "Feuilles", segment: "feuilles" },
    ],
  },
  reglages: {
    title: "Réglages",
    tabs: [
      { key: "settings", label: "Club", segment: "settings" },
      { key: "teams", label: "Équipes", segment: "teams" },
      { key: "gymnases", label: "Gymnases", segment: "gymnases" },
      { key: "integrations", label: "Intégrations", segment: "integrations" },
      // Réunies avec Intégrations dans « Connexions » au lot 3 du plan 38.
      { key: "sync", label: "Synchronisation", segment: "sync" },
    ],
  },
} as const satisfies Record<string, AdminSectionDefinition>;

export type AdminSectionKey = keyof typeof ADMIN_SECTIONS;

/** Clés d'onglet valides pour une section donnée. */
export type AdminTabKey<S extends AdminSectionKey> = (typeof ADMIN_SECTIONS)[S]["tabs"][number]["key"];
