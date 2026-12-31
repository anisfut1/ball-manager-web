import Link from "next/link";
import { ChevronRight, Trophy } from "lucide-react";

/** Classement visible de tous, même sans être identifié (retour du club, 2026-10-08). */
export function LeaderboardLink({ clubSlug }: { clubSlug: string }) {
  return (
    <Link href={`/public/${clubSlug}/tables/classement`} data-interactive="true" className="surface-card row-link flex items-center gap-3 px-4 py-3.5 sm:px-5">
      <Trophy aria-hidden strokeWidth={1.6} className="size-5 shrink-0 text-muted" />
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold text-foreground">Classement des tables</span>
        <span className="block text-[13px] text-muted">Le podium de la saison et tout le classement</span>
      </span>
      <ChevronRight aria-hidden strokeWidth={1.75} className="row-chevron size-4 shrink-0 text-subtle" />
    </Link>
  );
}
