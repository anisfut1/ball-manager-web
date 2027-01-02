import Link from "next/link";
import { cn } from "@/components/ui/cn";
import { PhotoWithFallback } from "@/components/ui/PhotoWithFallback";
import type { TableLeaderboardEntryDto } from "@/lib/api/publicTables";
import { monogram } from "@/lib/ui/accent";
import styles from "./podium.module.css";

/** Place à l'écran : 2e, 1er, 3e. Dans la page, l'ordre reste celui du classement (lecteur d'écran, clavier). */
const PLACE = ["order-2", "order-1", "order-3"];

/** « Camille E. » : le nom entier est lu par les lecteurs d'écran et s'affiche au survol. */
export function shortName({ firstName, lastName }: TableLeaderboardEntryDto["licencie"]): string {
  const initial = lastName.trim().charAt(0);
  return initial ? `${firstName} ${initial.toUpperCase()}.` : firstName;
}

/**
 * Podium en verre teinté (plan 38). La couleur et la hauteur suivent le RANG
 * donné par l'API : deux premières places à égalité sont toutes deux dorées.
 */
export function Podium({ entries, hrefOf = () => null, compact = false }: { entries: TableLeaderboardEntryDto[]; hrefOf?: (entry: TableLeaderboardEntryDto) => string | null; /** En tête de la page Tables : des marches basses, posées sur la carte (plan 42). */ compact?: boolean }) {
  return (
    <section aria-label="Podium" className={cn(styles.frame, compact && styles.compact)}>
      <ol className={styles.steps}>
        {entries.map((entry, i) => (
          // Clé par position : deux entrées réduites peuvent partager un nom et un identifiant.
          <li key={`podium-${i}`} className="contents">
            <Spot entry={entry} href={hrefOf(entry)} place={PLACE[i]} first={compact} />
          </li>
        ))}
      </ol>
    </section>
  );
}

function Spot({ entry, href, place, first }: { entry: TableLeaderboardEntryDto; href: string | null; place?: string; /** Le prénom seul. */ first: boolean }) {
  const { licencie, done } = entry;
  const rank = Math.min(entry.rank, 3);
  const name = `${licencie.firstName} ${licencie.lastName}`;
  const props = { className: cn(styles.spot, place), "data-rank": rank, title: name };
  const content = (
    <>
      <span aria-hidden className={styles.face}>
        <PhotoWithFallback src={licencie.photoUrl} alt="" className={styles.portrait} fallback={<span className={styles.portrait}>{monogram(name)}</span>} />
        <span className={cn("type-numeric", styles.bead)}>{entry.rank}</span>
      </span>
      <span className={styles.step}>
        <span className="sr-only">{`${entry.rank === 1 ? "1re" : `${entry.rank}e`} place, ${name}, `}</span>
        <span aria-hidden className={styles.name}>
          {first ? licencie.firstName : shortName(licencie)}
        </span>
        <span className={cn("type-numeric", styles.count)}>{done}</span>
        <span className={styles.unit}> table{done > 1 ? "s" : ""}</span>
      </span>
    </>
  );
  return href ? (
    <Link href={href} {...props}>
      {content}
    </Link>
  ) : (
    <div {...props}>{content}</div>
  );
}
