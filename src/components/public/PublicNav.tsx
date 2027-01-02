"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, ClipboardList, House, Users, type LucideIcon } from "lucide-react";
import { cn } from "@/components/ui/cn";
import { usePublicIdentity } from "@/features/public/PublicIdentityProvider";

interface PublicNavItem {
  segment: "accueil" | "equipes" | "matchs" | "tables";
  label: string;
  icon: LucideIcon;
  /** Pages rangées en onglets de cette entrée. */
  tabs?: string[];
  /** Montrée seulement à une personne reconnue. */
  licensed?: boolean;
}

/**
 * Menu de l'espace public (plan 27, demandes du club) : court, et jamais une
 * entrée sans droit. Résultats et Dérogations sont des onglets de Matchs
 * (`PublicMatchHeader`). Accueil et Tables restent pour un visiteur : il se
 * connecte sur l'Accueil, et le classement des tables est public.
 */
const ITEMS: PublicNavItem[] = [
  { segment: "accueil", label: "Accueil", icon: House },
  // Retour du club, 2026-10-10 : la page de son équipe accessible en un geste.
  { segment: "equipes", label: "Équipe", icon: Users, licensed: true, tabs: ["entrainements", "sondages"] },
  { segment: "matchs", label: "Matchs", icon: CalendarDays, tabs: ["resultats", "derogations"] },
  { segment: "tables", label: "Tables", icon: ClipboardList },
];

/** `known` : déjà reconnu sur cet appareil ; garde la forme du menu pendant la vérification, rien ne surgit sous le doigt. */
function useItems(known: boolean): PublicNavItem[] {
  const { identity } = usePublicIdentity();
  const licensed = identity === undefined ? known : identity !== null;
  return ITEMS.filter((item) => licensed || !item.licensed);
}

const isCurrent = (item: PublicNavItem, segment: string | null) => segment !== null && (segment === item.segment || (item.tabs?.includes(segment) ?? false));

function useActiveSegment(clubSlug: string): string | null {
  const pathname = usePathname();
  const prefix = `/public/${clubSlug}/`;
  if (!pathname.startsWith(prefix)) return null;
  return pathname.slice(prefix.length).split("/")[0] ?? null;
}

/** Onglets horizontaux dans l'en-tête, ≥ lg. */
export function PublicTopTabs({ clubSlug, known }: { clubSlug: string; known: boolean }) {
  const active = useActiveSegment(clubSlug);
  const items = useItems(known);
  return (
    <nav aria-label="Espace public" className="hidden items-center gap-1 lg:flex">
      {items.map((item) => {
        const isActive = isCurrent(item, active);
        const Icon = item.icon;
        return (
          <Link
            key={item.segment}
            href={`/public/${clubSlug}/${item.segment}`}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "inline-flex h-[42px] items-center gap-2.5 rounded-full px-4 text-[15px] transition-colors duration-[var(--duration-base)]",
              isActive ? "bg-[rgb(0_0_0/0.07)] font-semibold text-foreground" : "font-medium text-muted hover:text-foreground",
            )}
          >
            <Icon aria-hidden strokeWidth={1.8} className="size-4" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Barre du bas, < lg — même gabarit que la barre de l'espace connecté (MobileChrome). */
export function PublicBottomNav({ clubSlug, known }: { clubSlug: string; known: boolean }) {
  const active = useActiveSegment(clubSlug);
  const items = useItems(known);
  return (
    <nav aria-label="Espace public" style={{ viewTransitionName: "bottom-nav" }} className="surface-glass surface-floating dock lg:hidden">
      <ul className="mx-auto flex h-[66px] items-stretch px-1">
        {items.map((item) => {
          const isActive = isCurrent(item, active);
          const Icon = item.icon;
          return (
            <li key={item.segment} className="flex-1">
              <Link
                href={`/public/${clubSlug}/${item.segment}`}
                aria-current={isActive ? "page" : undefined}
                data-press
                className={cn("dock-item group relative flex h-full flex-col items-center justify-center gap-1 text-[11.5px] transition-colors duration-[var(--duration-base)]", isActive ? "font-semibold text-foreground" : "text-muted")}
              >
                <Icon aria-hidden strokeWidth={1.8} className="size-[22px]" />
                <span className="max-w-full truncate px-1">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
