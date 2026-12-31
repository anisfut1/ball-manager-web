"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { ChevronRight, Search } from "lucide-react";
import { ClubLogo } from "@/components/ui/Logo";
import { cn } from "@/components/ui/cn";
import { LIST_LIMIT, searchClubs, type LandingClub } from "./club-search";
import styles from "./landing.module.css";

const clubHref = (slug: string) => `/public/${encodeURIComponent(slug)}`;

function ClubRows({ clubs }: { clubs: readonly LandingClub[] }) {
  return (
    <ul className="divide-y divide-[rgb(0_0_0/0.07)]">
      {clubs.map((club) => (
        <li key={club.slug}>
          <Link href={clubHref(club.slug)} className="flex min-h-16 items-center gap-4 rounded-[24px] px-3.5 py-2.5 text-[17px] font-semibold tracking-[-0.02em] text-[#1d1d1f] transition-colors duration-150 hover:bg-white/70 sm:text-lg">
            <ClubLogo name={club.name} src={club.logoUrl} size="md" className="rounded-full" />
            <span className="min-w-0 flex-1 text-left">{club.name}</span>
            <ChevronRight aria-hidden className="size-5 shrink-0" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/**
 * « Trouvez votre club » : une capsule pour un seul club, une liste jusqu'à six, une recherche au-delà. Les clubs sont
 * déjà dans la page : chercher ne fait aucun appel. `<details>` : la liste entière s'ouvre aussi sans JavaScript.
 */
export function ClubFinder({ clubs }: { clubs: readonly LandingClub[] }) {
  const [query, setQuery] = useState("");
  const inputId = useId();
  const [only] = clubs;
  if (!only) return null;

  if (clubs.length === 1) {
    return (
      <Link href={clubHref(only.slug)} className={cn(styles.glass, "group flex min-h-[92px] items-center gap-4 rounded-full py-3.5 pl-4 pr-6 text-[#1d1d1f] sm:min-h-[104px]")}>
        <ClubLogo name={only.name} src={only.logoUrl} size="lg" className="rounded-full" />
        <span className="min-w-0 flex-1 text-left">
          <span className="block text-lg font-semibold leading-tight tracking-[-0.022em] sm:text-[22px]">{only.name}</span>
          <span className="mt-1 block text-[15px] font-medium text-[#5f5f64]">Ouvrir la page du club</span>
        </span>
        <ChevronRight aria-hidden className="size-6 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5" />
      </Link>
    );
  }

  if (clubs.length <= LIST_LIMIT) return <div className={cn(styles.glass, "rounded-[34px] p-2.5")}><ClubRows clubs={clubs} /></div>;

  const searching = query.trim() !== "";
  const found = searchClubs(clubs, query);
  return (
    <div className="flex flex-col gap-3">
      <div className={cn(styles.glass, "flex h-[68px] items-center gap-3.5 rounded-full px-6 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#1d1d1f] sm:h-[76px]")}>
        <Search aria-hidden className="size-6 shrink-0 text-[#1d1d1f]" />
        <label htmlFor={inputId} className="sr-only">Nom de votre club</label>
        <input id={inputId} type="search" value={query} onChange={(event) => setQuery(event.target.value)} autoComplete="off" placeholder="Nom de votre club" className="h-full min-w-0 flex-1 bg-transparent text-lg font-medium tracking-[-0.02em] text-[#1d1d1f] outline-none placeholder:text-[#5f5f64] sm:text-xl" />
      </div>
      <p role="status" className="sr-only">{!searching ? "" : found.length === 0 ? "Aucun club à ce nom" : found.length === 1 ? "1 club" : `${found.length} clubs`}</p>
      {searching ? (
        <div className={cn(styles.glass, "rounded-[34px] p-2.5 text-left")}>
          {found.length > 0 ? (
            <ClubRows clubs={found} />
          ) : (
            <div className="px-4 py-3">
              <p className="text-lg font-semibold tracking-[-0.02em] text-[#1d1d1f]">Aucun club à ce nom</p>
              <p className="mt-1 text-[15px] leading-relaxed text-[#5f5f64]">Vérifiez le nom, ou demandez à votre club s&apos;il utilise Ball Manager.</p>
            </div>
          )}
        </div>
      ) : (
        <details className="group">
          <summary className="mx-auto flex min-h-11 w-fit cursor-pointer list-none items-center rounded-full px-5 text-base font-semibold text-[#1d1d1f] underline decoration-[rgb(0_0_0/0.25)] underline-offset-4 hover:decoration-current [&::-webkit-details-marker]:hidden">
            <span className="group-open:hidden">Voir les {clubs.length} clubs</span>
            <span className="hidden group-open:inline">Réduire la liste</span>
          </summary>
          <div className={cn(styles.glass, "mt-2 rounded-[34px] p-2.5")}><ClubRows clubs={clubs} /></div>
        </details>
      )}
    </div>
  );
}
