import type { ReactNode } from "react";
import type { ClubRole } from "@/lib/permissions/roles";
import { DEROGATION_REQUEST_ROLES, hasAnyRole, isClubAdmin } from "@/lib/permissions/roles";
import { TEAM_LIFE_MANAGER_ROLES } from "@/features/team-life/roles";
import { POLL_MANAGER_ROLES } from "@/features/polls/roles";
import { ADMIN_SECTIONS, type AdminSectionKey } from "@/features/admin/admin-sections";

/**
 * Configuration de navigation (sérialisable : passée des Server Components
 * au shell client). N'expose QUE des routes réelles, et seulement aux rôles
 * que la page derrière laisse entrer — mêmes règles que les guards
 * `require*Context` (sinon : aller-retour redirigé vers le dashboard).
 */
export type NavIcon =
  | "home"
  | "matches"
  | "results"
  | "planning"
  | "trainings"
  | "players"
  | "tables"
  | "integrations"
  | "teams"
  | "sync"
  | "issues"
  | "stats"
  | "derogations"
  | "fbi"
  | "venues"
  | "settings"
  | "tasks"
  | "polls"
  | "platform"
  | "clubs";

export interface NavItem {
  href: string;
  label: string;
  icon: NavIcon;
  /** `true` : actif aussi sur les sous-routes (ex. détail d'un match). */
  prefix?: boolean;
  /** Autres routes (sous-routes comprises) pour lesquelles l'entrée est aussi active : pages rangées en onglets. */
  alsoActive?: string[];
  /** Compteur affiché à droite du libellé (rendu côté serveur). */
  badge?: ReactNode;
}

export interface NavSection {
  label?: string;
  items: NavItem[];
}

/** Entrée de menu d'une section à onglets : ouvre le premier onglet, reste active sur les autres. */
function adminSectionItem(base: string, section: AdminSectionKey, icon: NavIcon, badge?: ReactNode): NavItem {
  const { title, tabs } = ADMIN_SECTIONS[section];
  const [first, ...others] = tabs;
  const route = (segment: string) => `${base}/admin/${segment}`;
  return { href: route(first.segment), label: title, icon, alsoActive: others.map((tab) => route(tab.segment)), badge };
}

export function buildClubNav(slug: string, roles: readonly ClubRole[], badges: { suivi?: ReactNode } = {}): NavSection[] {
  const base = `/c/${slug}`;
  const main: NavItem[] = [
    { href: `${base}/dashboard`, label: "Accueil", icon: "home" },
    { href: `${base}/matchs`, label: "Matchs", icon: "matches", prefix: true },
    // Retour du club, 2026-10-01 : « ici aussi dans le menu me faut le classement, c'est pas only public ».
    { href: `${base}/resultats`, label: "Résultats", icon: "results" },
    { href: `${base}/joueurs`, label: "Joueurs", icon: "players", prefix: true },
    // Vie d'équipe (Lot 1, 2026-10-09) : matchs + entraînements de toutes les équipes.
    { href: `${base}/planning`, label: "Planning", icon: "planning" },
    // Lot 4 : page de chaque équipe (vue d'ensemble, planning, effectif).
    { href: `${base}/equipes`, label: "Équipes", icon: "teams", prefix: true },
  ];
  if (hasAnyRole(roles, TEAM_LIFE_MANAGER_ROLES)) {
    main.push({ href: `${base}/entrainements`, label: "Entraînements", icon: "trainings", prefix: true });
  }
  if (hasAnyRole(roles, ["club_admin", "responsable_tables"])) {
    main.push({ href: `${base}/tables`, label: "Tables de marque", icon: "tables", prefix: true });
  }
  // Demandes de dérogation internes (coach → coordinateur), retour du club 2026-10-01.
  if (hasAnyRole(roles, DEROGATION_REQUEST_ROLES)) {
    main.push({ href: `${base}/derogations`, label: "Dérogations", icon: "derogations", prefix: true });
  }

  // Sondages du club : club_admin et correspondant_club (hors « Administration », réservée au club_admin).
  if (hasAnyRole(roles, POLL_MANAGER_ROLES)) {
    main.push({ href: `${base}/sondages`, label: "Sondages", icon: "polls", prefix: true });
  }

  const sections: NavSection[] = [{ items: main }];

  // 3 entrées (décision du club, 2026-12-24) : « Suivi » et « Réglages » ouvrent leur premier onglet, les
  // autres pages d'administration sont leurs onglets (features/admin/admin-sections.ts), à la même adresse.
  if (isClubAdmin(roles)) {
    sections.push({
      label: "Administration",
      items: [
        adminSectionItem(base, "suivi", "issues", badges.suivi),
        // Checklist hebdomadaire des coachs (demande du club, 2026-11-30).
        { href: `${base}/admin/taches-coachs`, label: "Tâches coachs", icon: "tasks" },
        adminSectionItem(base, "reglages", "settings"),
      ],
    });
  }

  return sections;
}

export function buildPlatformNav(): NavSection[] {
  return [
    {
      label: "Plateforme",
      items: [{ href: "/platform/clubs", label: "Clubs", icon: "clubs", prefix: true }],
    },
  ];
}

/**
 * Barre du bas mobile : Accueil, Matchs, Dérogations (demandes internes) — sinon Joueurs —,
 * Tables, puis « Menu » (toutes les autres sections). Retour du club,
 * 2026-10-01 : « dans le menu en bas remplace joueurs par dérogations ».
 */
export function buildMobilePrimary(sections: NavSection[]): NavItem[] {
  const all = sections.flatMap((section) => section.items);
  const pick = (icon: NavIcon) => all.find((item) => item.icon === icon);
  const third = pick("derogations") ?? pick("players");
  return [pick("home"), pick("matches"), third, pick("tables")].filter((item): item is NavItem => Boolean(item));
}

export function isActive(pathname: string, item: NavItem): boolean {
  if (pathname === item.href) return true;
  if (item.prefix && pathname.startsWith(`${item.href}/`)) return true;
  return item.alsoActive?.some((route) => pathname === route || pathname.startsWith(`${route}/`)) ?? false;
}
