"use client";

import { PersonAvatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import type { PublicLicencieMatch } from "@/lib/api/publicTables";

/** Prénom + initiale : jamais plus (ni email, ni date de naissance, ni licence) sur une page publique. */
export const licencieDisplayName = (l: PublicLicencieMatch) => `${l.firstName} ${l.lastInitial}.`;

/** Pendant la recherche : deux lignes fantômes à la place des résultats (pas de gros spinner). */
export function LicensedResultsSkeleton() {
  return (
    <div role="status" aria-label="Recherche en cours" className="divide-y divide-border">
      {[0, 1].map((i) => (
        <div key={i} className="flex h-16 items-center gap-3">
          <span className="skeleton size-9 rounded-full" />
          <span className="skeleton h-3 w-28 rounded-full" />
        </div>
      ))}
    </div>
  );
}

/**
 * Fiches trouvées (au plus 5, prénom + initiale). Une ligne entière est le
 * bouton « C'est moi » : grande cible tactile, clavier natif.
 */
export function LicensedSearchResults({ results, onChoose, onNotFound }: { results: PublicLicencieMatch[]; onChoose: (licencie: PublicLicencieMatch) => void; onNotFound: () => void }) {
  return (
    <div className="licensed-rise flex flex-col">
      <p className="px-1 text-sm text-muted">{results.length > 1 ? `${results.length} licenciés correspondent, lequel es-tu ?` : "Est-ce toi ?"}</p>
      <ul className="divide-y divide-border">
        {results.map((l) => (
          <li key={l.id}>
            <button type="button" onClick={() => onChoose(l)} className="group flex min-h-16 w-full items-center gap-3 py-2.5 text-left">
              <PersonAvatar name={licencieDisplayName(l)} />
              <span className="min-w-0 flex-1 truncate text-base font-semibold text-foreground">{licencieDisplayName(l)}</span>
              <span className="inline-flex h-10 shrink-0 items-center rounded-full bg-surface-muted px-4 text-[15px] font-semibold text-foreground transition-colors group-hover:bg-surface-sunken">C&apos;est moi</span>
            </button>
          </li>
        ))}
      </ul>
      <button type="button" onClick={onNotFound} className="min-h-11 self-start px-1 text-[15px] font-medium text-muted hover:text-foreground">
        Ce n&apos;est aucun de ces noms
      </button>
    </div>
  );
}

/** Aucun licencié : jamais de message technique, une piste et une issue. */
export function LicensedNoResult({ onNotFound }: { onNotFound: () => void }) {
  return (
    <div role="status" className="licensed-rise flex flex-col gap-4">
      <div className="px-1">
        <p className="type-card text-foreground">Aucun licencié à ce nom</p>
        <p className="mt-0.5 text-[15px] leading-snug text-muted">Vérifie l&apos;orthographe, ou écris-le comme sur la licence</p>
      </div>
      <Button size="lg" onClick={onNotFound}>
        Prévenir le club
      </Button>
    </div>
  );
}
