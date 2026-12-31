"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import type { PublicViewer } from "@/lib/api/publicViewerState";
import { openClubSpaceAction } from "@/server/actions/auth";

/** Entrée dans l'espace club, seulement pour qui y a droit : un lien si la session du club est ouverte, sinon elle s'ouvre avec le compte. */
export function ClubSpaceEntry({ viewer, clubSlug, className, role, onOpen, children }: { viewer: PublicViewer | null; clubSlug: string; className: string; role?: "menuitem"; onOpen?: () => void; children: ReactNode }) {
  if (!viewer?.clubAccess) return null;
  if (viewer.clubSession) {
    return (
      <Link href={`/c/${clubSlug}/dashboard`} role={role} onClick={onOpen} className={className}>
        {children}
      </Link>
    );
  }
  return (
    <form action={openClubSpaceAction.bind(null, clubSlug)}>
      <button type="submit" role={role} className={className}>
        {children}
      </button>
    </form>
  );
}
