"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/components/ui/cn";
import { NAV_ICONS } from "./icons";
import { isActive, type NavItem, type NavSection } from "./nav";
import { UserMenu } from "./UserMenu";
import { BrandMark } from "@/components/brand/BrandMark";
import { PLATFORM_NAME } from "@/config/site";
import { WorkspaceSwitcher } from "./WorkspaceSwitcher";
import type { ShellUser, ShellWorkspace } from "./types";

export function NavLink({ item, active, onNavigate }: { item: NavItem; active: boolean; onNavigate?: () => void }) {
  const Icon = NAV_ICONS[item.icon];
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group relative flex min-h-11 items-center gap-3 rounded-full px-3.5 text-[15px] font-medium transition-[background-color,color] duration-[var(--duration-base)]",
        active
          ? "bg-[rgb(0_0_0/0.07)] font-semibold text-foreground"
          : "text-muted hover:bg-[rgb(0_0_0/0.04)] hover:text-foreground",
      )}
    >
      <Icon aria-hidden strokeWidth={1.8} className={cn("size-[19px] shrink-0 transition-colors duration-[var(--duration-base)]", active ? "text-foreground" : "text-subtle group-hover:text-muted")} />
      <span className="truncate">{item.label}</span>
      {item.badge ? <span className="ml-auto inline-flex shrink-0">{item.badge}</span> : null}
    </Link>
  );
}

export function NavSections({ sections, onNavigate }: { sections: NavSection[]; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <>
      {sections.map((section, index) => (
        <div key={section.label ?? index} className="flex flex-col gap-0.5">
          {section.label ? <p className="px-3.5 pb-2 pt-5 text-[13px] text-subtle">{section.label}</p> : null}
          <ul className="flex flex-col gap-0.5">
            {section.items.map((item) => (
              <li key={item.href}>
                <NavLink item={item} active={isActive(pathname, item)} onNavigate={onNavigate} />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </>
  );
}

export function Sidebar({
  sections,
  current,
  workspaces,
  user,
  isPlatformAdmin,
  platformLabel,
  variant,
  licenseeHref,
}: {
  sections: NavSection[];
  current: ShellWorkspace | null;
  workspaces: ShellWorkspace[];
  user: ShellUser;
  isPlatformAdmin: boolean;
  platformLabel: string;
  variant: "club" | "platform";
  licenseeHref?: string;
}) {
  return (
    <aside style={{ viewTransitionName: "app-sidebar" }} className="surface-glass surface-floating fixed bottom-[18px] left-[18px] top-[18px] z-30 hidden w-[calc(var(--sidebar-width)-18px)] flex-col rounded-[28px] lg:flex">
      {/* Marque Ball Manager (2026-10-02) — au-dessus du club courant. */}
      <Link href="/" className="mx-3 mt-3.5 flex min-h-11 items-center gap-2.5 rounded-full px-2.5 transition-colors duration-[var(--duration-base)] hover:bg-[rgb(0_0_0/0.04)]">
        <BrandMark className="size-6 rounded-[6px]" />
        <span className="text-[15px] font-semibold tracking-[-0.02em] text-foreground">{PLATFORM_NAME}</span>
      </Link>
      <div className="px-3 pb-2 pt-1">
        <WorkspaceSwitcher current={current} workspaces={workspaces} platformLabel={platformLabel} />
      </div>
      <nav aria-label="Navigation principale" className="scrollbar-none flex-1 overflow-y-auto px-3 pb-4 pt-2">
        {variant === "platform" && workspaces.length > 0 ? (
          <Link href="/" className="mb-2 flex min-h-9 items-center gap-2.5 rounded-[var(--radius-sm)] px-2.5 text-sm text-muted transition-colors duration-[var(--duration-base)] hover:bg-surface-muted hover:text-foreground">
            <ArrowLeft aria-hidden strokeWidth={1.5} className="size-4 text-subtle" />
            Retour à mes clubs
          </Link>
        ) : null}
        <NavSections sections={sections} />
      </nav>
      <div className="border-t border-border p-3">
        <UserMenu user={user} clubSlugs={workspaces.map((w) => w.slug)} isPlatformAdmin={isPlatformAdmin} platformActive={variant === "platform"} licenseeHref={licenseeHref} />
      </div>
    </aside>
  );
}
