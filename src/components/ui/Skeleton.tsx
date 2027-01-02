import { cn } from "./cn";

/** Bloc de chargement neutre et fixe. */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("skeleton", className)} />;
}

/** Squelette de page générique : en-tête + grille de cartes. */
export function PageSkeleton({ cards = 4, label = "Chargement" }: { cards?: number; label?: string }) {
  return (
    <div role="status" aria-live="polite" data-loading="page" className="mx-auto flex w-full max-w-[var(--content-default)] flex-col gap-8 px-4 py-6 sm:px-6 sm:py-8 lg:px-10 lg:py-10">
      <span className="sr-only">{label}…</span>
      <div className="flex flex-col gap-3">
                <Skeleton className="h-9 w-64 max-w-full" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {Array.from({ length: cards }, (_, i) => (
          <div key={i} className="surface-card flex flex-col gap-3 p-5">
            <div className="flex items-center gap-3">
              <Skeleton className="size-8" />
              <div className="flex flex-1 flex-col gap-2">
                <Skeleton className="h-3.5 w-1/2" />
                <Skeleton className="h-3 w-1/3" />
              </div>
            </div>
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-4/5" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Squelette de liste (lignes). Longue attente : le logo se pose au centre (`SlowLogo`), sauf pour un simple morceau de page (`part`) ou dans un panneau. */
export function ListSkeleton({ rows = 5, part = false }: { rows?: number; /** La page est déjà là, seul ce bloc charge. */ part?: boolean }) {
  return (
    <div role="status" data-loading={part ? undefined : "page"}>
      <span className="sr-only">Chargement…</span>
      <div aria-hidden className="surface-card divide-y divide-border">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex items-center gap-3 px-4 py-3.5">
            <Skeleton className="size-8 rounded-full" />
            <div className="flex flex-1 flex-col gap-2">
              <Skeleton className="h-3.5 w-2/5" />
              <Skeleton className="h-3 w-1/4" />
            </div>
            <Skeleton className="h-6 w-16" />
          </div>
        ))}
      </div>
    </div>
  );
}
