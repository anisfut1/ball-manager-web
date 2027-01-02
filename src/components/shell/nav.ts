import type { ReactNode } from "react";
import type { ClubRole } from "@/lib/permissions/roles";
import { hasAnyRole, isClubAdmin } from "@/lib/permissions/roles";
import { POLL_MANAGER_ROLES } from "@/features/polls/roles";
import { ADMIN_SECTIONS, type AdminSectionKey } from "@/features/admin/admin-sections";
import { clubSection, type ClubSectionKey } from "./club-sections";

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

/** Entrée de menu d'une section de pages en onglets : ouvre la première, active sur toutes celles permises. */
function clubSectionItem(slug: string, section: ClubSectionKey, icon: NavIcon, roles: readonly ClubRole[]): NavItem {
  const { title, tabs } = clubSection(slug, section, roles);
  const [first, ...others] = tabs;
  return { href: first!.href, label: title, icon, prefix: true, alsoActive: others.map((t) => t.href) };
}

export function buildClubNav(slug: string, roles: readonly ClubRole[], badges: { suivi?: ReactNode; settings?: ReactNode } = {}): NavSection[] {
  const base = `/c/${slug}`;
  const main: NavItem[] = [
    { href: `${base}/dashboard`, label: "Accueil", icon: "home" },
    // Résultats, Dérogations ; puis Joueurs, Entraînements, Planning : en onglets de leur section (plan 27).
    clubSectionItem(slug, "matchs", "matches", roles),
    clubSectionItem(slug, "equipes", "teams", roles),
  ];
  if (hasAnyRole(roles, ["club_admin", "responsable_tables"])) {
    main.push({ href: `${base}/tables`, label: "Tables de marque", icon: "tables", prefix: true });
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
        adminSectionItem(base, "reglages", "settings", badges.settings),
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

/** Barre du bas mobile : Accueil, Matchs, Équipes, Tables, puis « Menu » (toutes les autres sections, le compte). */
export function buildMobilePrimary(sections: NavSection[]): NavItem[] {
  const all = sections.flatMap((section) => section.items);
  const pick = (icon: NavIcon) => all.find((item) => item.icon === icon);
  return [pick("home"), pick("matches"), pick("teams"), pick("tables")].filter((item): item is NavItem => Boolean(item));
}

export function isActive(pathname: string, item: NavItem): boolean {
  if (pathname === item.href) return true;
  if (item.prefix && pathname.startsWith(`${item.href}/`)) return true;
  return item.alsoActive?.some((route) => pathname === route || pathname.startsWith(`${route}/`)) ?? false;
}
