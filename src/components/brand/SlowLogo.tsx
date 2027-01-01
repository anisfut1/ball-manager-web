import { LOGO_PATHS } from "@/features/landing/logo-motion";

/**
 * Page encore en gris après 1,5 seconde (plan 41) : le logo BM au centre, traversé lentement par une ombre. Posé une fois
 * dans la mise en page racine, donc jamais deux à l'écran ; `.slow-logo` (globals.css) le montre tant qu'un squelette de
 * page (`data-loading="page"`) est là. Aucun JavaScript, aucun contenu retardé.
 */
export function SlowLogo() {
  const shape = (
    <>
      <path d={LOGO_PATHS.b} />
      <path d={LOGO_PATHS.m} />
    </>
  );
  return (
    <div aria-hidden className="slow-logo">
      <svg viewBox="80 270 865 482" width="104">
        <defs>
          <mask id="slow-logo-cut">
            <rect width="1300" height="900" fill="#fff" />
            <g fill="#000">
              {LOGO_PATHS.lines.map((d) => (
                <path key={d} d={d} />
              ))}
            </g>
          </mask>
          <linearGradient id="slow-logo-shade">
            <stop offset="0" stopColor="#fff" stopOpacity="0" />
            <stop offset=".5" stopColor="#fff" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <mask id="slow-logo-light">
            <g data-shade>
              <rect width="760" height="900" fill="url(#slow-logo-shade)" transform="skewX(-14)" />
            </g>
          </mask>
        </defs>
        <g mask="url(#slow-logo-cut)">
          <g fill="#d3d3da">{shape}</g>
          <g fill="#1c1c1e" mask="url(#slow-logo-light)">
            {shape}
          </g>
        </g>
      </svg>
    </div>
  );
}
