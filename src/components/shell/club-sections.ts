import { TEAM_LIFE_MANAGER_ROLES } from "@/features/team-life/roles";
import { DEROGATION_REQUEST_ROLES, hasAnyRole, type ClubRole } from "@/lib/permissions/roles";

/**
 * Pages de l'espace club rangées en onglets (plan 27) : source unique du menu
 * (`nav.ts` : une entrée par section) et de la barre d'onglets
 * (`ListHeader`, par `sectionTabs`). Une page garde son adresse ; un onglet sans droit
 * n'existe pas, il n'est jamais grisé ni verrouillé.
 */
interface SectionTab {
  key: string;
  label: string;
  /** Segment de route sous `/c/{slug}/`. */
  segment: string;
  /** Mêmes rôles que la garde de la page ; absent : tout membre du club. */
  roles?: readonly ClubRole[];
}

const CLUB_SECTIONS = {
  matchs: {
    title: "Matchs",
    tabs: [
      { key: "matchs", label: "Matchs", segment: "matchs" },
      { key: "resultats", label: "Résultats", segment: "resultats" },
      // Demandes internes (coach → coordinateur). Les dérogations FBI sont dans Suivi.
      { key: "derogations", label: "Dérogations", segment: "derogations", roles: DEROGATION_REQUEST_ROLES },
    ],
  },
  equipes: {
    title: "Équipes",
    tabs: [
      { key: "equipes", label: "Équipes", segment: "equipes" },
      { key: "joueurs", label: "Joueurs", segment: "joueurs" },
      { key: "entrainements", label: "Entraînements", segment: "entrainements", roles: TEAM_LIFE_MANAGER_ROLES },
      { key: "planning", label: "Planning", segment: "planning" },
    ],
  },
} as const satisfies Record<string, { title: string; tabs: readonly SectionTab[] }>;

export type ClubSectionKey = keyof typeof CLUB_SECTIONS;
export type ClubTabKey<S extends ClubSectionKey> = (typeof CLUB_SECTIONS)[S]["tabs"][number]["key"];

/** Titre de la section et onglets que ces rôles peuvent ouvrir. */
export function clubSection(slug: string, section: ClubSectionKey, roles: readonly ClubRole[]): { title: string; tabs: { key: string; label: string; href: string }[] } {
  const { title, tabs } = CLUB_SECTIONS[section];
  return {
    title,
    tabs: (tabs as readonly SectionTab[]).filter((t) => !t.roles || hasAnyRole(roles, t.roles)).map((t) => ({ key: t.key, label: t.label, href: `/c/${slug}/${t.segment}` })),
  };
}

/** Pages sœurs d'une section, pour le titre d'une page de liste (`ListHeader`). */
export function sectionTabs<S extends ClubSectionKey>(slug: string, section: S, active: ClubTabKey<S>, roles: readonly ClubRole[]): { href: string; label: string; active: boolean }[] {
  return clubSection(slug, section, roles).tabs.map((tab) => ({ href: tab.href, label: tab.label, active: tab.key === active }));
}
