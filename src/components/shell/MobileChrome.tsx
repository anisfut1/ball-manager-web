"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import { Check, House, LayoutGrid, LogOut, Menu, MonitorSmartphone, ShieldCheck } from "lucide-react";
import { setIgnoreClubSession } from "@/lib/account/client";
import { SignOutEverywhereSheet } from "@/features/session/SignOutEverywhereSheet";
import { Sheet } from "@/components/ui/Sheet";
import { ClubLogo } from "@/components/ui/Logo";
import { BrandMark } from "@/components/brand/BrandMark";
import { cn } from "@/components/ui/cn";
import { TabIndicator } from "@/components/motion/TabIndicator";
import { SignOutForm } from "@/features/session/SignOutForm";
import { NAV_ICONS } from "./icons";
import { isActive, type NavItem, type NavSection } from "./nav";
import { NavSections } from "./Sidebar";
import { UserAvatar } from "./UserMenu";
import type { ShellUser, ShellWorkspace } from "./types";

/**
 * Chrome mobile/tablette (< lg) : topbar compacte + barre du bas native
 * (4 destinations + Menu) + feuille « Menu » avec toute la navigation,
 * les clubs et le compte. Cibles ≥ 44 px, safe-area iOS respectée.
 */
export function MobileChrome({
  sections,
  primary,
  current,
  workspaces,
  user,
  isPlatformAdmin,
  platformLabel,
  variant,
  licenseeHref,
}: {
  sections: NavSection[];
  primary: NavItem[];
  current: ShellWorkspace | null;
  workspaces: ShellWorkspace[];
  user: ShellUser;
  isPlatformAdmin: boolean;
  platformLabel: string;
  variant: "club" | "platform";
  licenseeHref?: string;
}) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [everywhere, setEverywhere] = useState(false);
  const navRef = useRef<HTMLUListElement>(null);
  const close = useCallback(() => setMenuOpen(false), []);
  const primaryActive = primary.some((item) => isActive(pathname, item));

  return (
    <>
      <header style={{ viewTransitionName: "site-header" }} className="surface-glass sticky top-0 z-30 border-b border-border lg:hidden">
        <div className="flex h-[var(--topbar-height)] items-center gap-3 px-4 sm:px-6">
          {current ? <ClubLogo name={current.name} src={current.logoUrl} size="sm" /> : <BrandMark />}
          <p className="min-w-0 flex-1 truncate text-[15px] font-medium text-foreground">{current?.name ?? platformLabel}</p>
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Ouvrir le menu du compte"
            className="-mr-1.5 inline-flex size-11 items-center justify-center rounded-full"
          >
            <UserAvatar name={user.displayName} />
          </button>
        </div>
      </header>

      <nav aria-label="Navigation principale" style={{ viewTransitionName: "bottom-nav" }} className="surface-glass pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-border lg:hidden">
        <ul ref={navRef} className="relative mx-auto flex h-[var(--bottom-nav-height)] max-w-xl items-stretch px-2">
          {primary.map((item) => {
            const Icon = NAV_ICONS[item.icon];
            const active = isActive(pathname, item);
            return (
              <li key={item.href} className="flex-1">
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  data-press
                  className={cn("group relative flex h-full flex-col items-center justify-center gap-1 text-xs transition-colors duration-[var(--duration-base)]", active ? "font-medium text-foreground" : "text-muted")}
                >
                  <Icon aria-hidden strokeWidth={1.5} className="size-5" />
                  <span className="max-w-full truncate px-1">{shortLabel(item.label)}</span>
                </Link>
              </li>
            );
          })}
          <li className="flex-1">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-expanded={menuOpen}
              aria-haspopup="dialog"
              className={cn("group relative flex h-full w-full flex-col items-center justify-center gap-1 text-xs transition-colors duration-[var(--duration-base)]", !primaryActive || menuOpen ? "font-medium text-foreground" : "text-muted")}
            >
              <span aria-hidden className={cn("absolute inset-x-4 top-0 h-0.5 bg-accent", !primaryActive ? "opacity-100" : "opacity-0")} />
              <Menu aria-hidden strokeWidth={1.5} className="size-5" />
              Menu
            </button>
          </li>
          <TabIndicator containerRef={navRef} edge="top" inset={16} className="bg-accent" />
        </ul>
      </nav>

      <Sheet open={menuOpen} onClose={close} title="Menu" side="bottom">
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-3 rounded-[var(--radius-md)] border border-border bg-surface-raised p-3">
            <UserAvatar name={user.displayName} className="size-10 text-[13px]" />
            <div className="text-reflow flex-1">
              <p className="truncate text-sm font-medium text-foreground">{user.displayName}</p>
              {user.email && user.email !== user.displayName ? <p className="truncate text-xs text-muted">{user.email}</p> : null}
            </div>
          </div>

          <nav aria-label="Toutes les sections" className="flex flex-col pl-3">
            <NavSections sections={sections} onNavigate={close} />
          </nav>

          {workspaces.length > 1 || variant === "platform" ? (
            <div className="flex flex-col gap-0.5 pl-3">
              <p className="px-2.5 pb-2 pt-6 text-[13px] text-subtle">Vos clubs</p>
              {workspaces.map((ws) => (
                <Link key={ws.slug} href={`/c/${ws.slug}/dashboard`} onClick={close} className="flex min-h-11 items-center gap-3 rounded-[var(--radius-sm)] px-3 text-sm text-foreground hover:bg-surface-muted">
                  <ClubLogo name={ws.name} src={ws.logoUrl} size="xs" />
                  <span className="flex-1 truncate">{ws.name}</span>
                  {ws.slug === current?.slug ? <Check aria-hidden className="size-4 text-subtle" /> : null}
                </Link>
              ))}
              {workspaces.length > 1 ? (
                <Link href="/" onClick={close} className="flex min-h-11 items-center gap-3 rounded-[var(--radius-sm)] px-3 text-sm text-muted hover:bg-surface-muted hover:text-foreground">
                  <LayoutGrid aria-hidden strokeWidth={1.5} className="size-4" />
                  Tous mes clubs
                </Link>
              ) : null}
            </div>
          ) : null}

          <div className="mt-3 flex flex-col gap-1 border-t border-border pt-3">
            {isPlatformAdmin && variant !== "platform" ? (
              <Link href="/platform/clubs" onClick={close} className="flex min-h-11 items-center gap-3 rounded-[var(--radius-sm)] px-3 text-sm text-foreground hover:bg-surface-muted">
                <ShieldCheck aria-hidden strokeWidth={1.5} className="size-4 text-muted" />
                Administration plateforme
              </Link>
            ) : null}
            {licenseeHref ? (
              <Link
                href={licenseeHref}
                onClick={() => {
                  setIgnoreClubSession(false);
                  close();
                }}
                className="flex min-h-11 items-center gap-3 rounded-[var(--radius-sm)] px-3 text-sm text-foreground hover:bg-surface-muted"
              >
                <House aria-hidden strokeWidth={1.5} className="size-4 text-muted" />
                Mon espace licencié
              </Link>
            ) : null}
            <SignOutForm clubSlugs={workspaces.map((w) => w.slug)}>
              <button type="submit" className="flex min-h-11 w-full items-center gap-3 rounded-[var(--radius-sm)] px-3 text-sm text-danger hover:bg-danger-soft">
                <LogOut aria-hidden strokeWidth={1.5} className="size-4" />
                Se déconnecter
              </button>
            </SignOutForm>
            <button
              type="button"
              onClick={() => {
                close();
                setEverywhere(true);
              }}
              className="flex min-h-11 w-full items-center gap-3 rounded-[var(--radius-sm)] px-3 text-sm text-danger hover:bg-danger-soft"
            >
              <MonitorSmartphone aria-hidden strokeWidth={1.5} className="size-4" />
              Se déconnecter partout
            </button>
          </div>
        </div>
      </Sheet>
      <SignOutEverywhereSheet open={everywhere} onClose={() => setEverywhere(false)} clubSlugs={workspaces.map((w) => w.slug)} />
    </>
  );
}

/** Libellés courts pour la barre du bas (≤ 10 caractères visibles). */
function shortLabel(label: string): string {
  if (label === "Tables de marque") return "Tables";
  return label;
}
