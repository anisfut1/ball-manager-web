"use client";

import { useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, ClipboardList, House, Users, type LucideIcon } from "lucide-react";
import { cn } from "@/components/ui/cn";
import { TabIndicator } from "@/components/motion/TabIndicator";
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
 * Menu de l'espace public (plan 27, demandes de Rida) : court, et jamais une
 * entrée sans droit. Résultats et Dérogations sont des onglets de Matchs
 * (`PublicMatchTabs`). Accueil et Tables restent pour un visiteur : il se
 * connecte sur l'Accueil, et le classement des tables est public.
 */
const ITEMS: PublicNavItem[] = [
  { segment: "accueil", label: "Accueil", icon: House },
  // Retour du club, 2026-10-10 : la page de son équipe accessible en un geste.
  { segment: "equipes", label: "Équipe", icon: Users, licensed: true },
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
  const ref = useRef<HTMLElement>(null);
  return (
    <nav ref={ref} aria-label="Espace public" className="relative hidden h-full items-stretch gap-1 lg:flex">
      {items.map((item) => {
        const isActive = isCurrent(item, active);
        const Icon = item.icon;
        return (
          <Link
            key={item.segment}
            href={`/public/${clubSlug}/${item.segment}`}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "relative inline-flex items-center gap-2 px-3 text-sm transition-colors duration-[var(--duration-base)]",
              isActive ? "font-medium text-foreground" : "text-muted hover:text-foreground",
            )}
          >
            <Icon aria-hidden strokeWidth={1.5} className="size-4" />
            {item.label}
          </Link>
        );
      })}
      <TabIndicator containerRef={ref} className="bottom-0 bg-white" />
    </nav>
  );
}

/** Barre du bas, < lg — même gabarit que la barre de l'espace connecté (MobileChrome). */
export function PublicBottomNav({ clubSlug, known }: { clubSlug: string; known: boolean }) {
  const active = useActiveSegment(clubSlug);
  const items = useItems(known);
  return (
    <nav aria-label="Espace public" style={{ viewTransitionName: "bottom-nav" }} className="surface-glass dock lg:hidden">
      <ul className="mx-auto flex h-[62px] max-w-xl items-stretch px-1.5">
        {items.map((item) => {
          const isActive = isCurrent(item, active);
          const Icon = item.icon;
          return (
            <li key={item.segment} className="flex-1">
              <Link
                href={`/public/${clubSlug}/${item.segment}`}
                aria-current={isActive ? "page" : undefined}
                data-press
                className={cn("dock-item group relative flex h-full flex-col items-center justify-center gap-0.5 text-[11px] transition-colors duration-[var(--duration-base)]", isActive ? "font-semibold text-accent-text" : "text-muted")}
              >
                <Icon aria-hidden strokeWidth={1.5} className="size-5" />
                <span className="max-w-full truncate px-1">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
