import { Eye } from "lucide-react";
import type { PublicViewer } from "@/lib/api/publicViewerState";

/** Dit pourquoi les noms sont abrégés. Rien pour un membre, ni quand on ne sait pas (`null`). */
export function ReducedNamesNote({ viewer }: { viewer: PublicViewer | null }) {
  if (!viewer || viewer.isMember) return null;
  return (
    <p className="flex items-center gap-2 text-[13px] text-muted">
      <Eye aria-hidden strokeWidth={1.5} className="size-4 shrink-0" />
      {viewer.account ? "Noms abrégés et sans photo tant que le club n'a pas validé ton compte" : "Noms abrégés et sans photo pour les visiteurs"}
    </p>
  );
}
