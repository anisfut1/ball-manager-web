"use client";

import { useCallback, useEffect, useId, useRef } from "react";
import { BALL_CENTER, LOGO_DURATION, LOGO_PATHS, logoFrame, type LogoFrame } from "./logo-motion";
import styles from "./landing.module.css";

const ORANGE = "#ff6a1a";
const INK = "#1d1d1f";
const PLAYED_KEY = "bm-logo-played";
/** Page lente : passé ce délai le logo est déjà affiché (landing.module.css), on ne l'efface pas pour le rejouer. */
const LATEST_START_MS = 3000;

/** Une fois par visite. Stockage bloqué : elle se rejoue, sans plus. */
function firstPlay(): boolean {
  try {
    if (window.sessionStorage.getItem(PLAYED_KEY)) return false;
    window.sessionStorage.setItem(PLAYED_KEY, "1");
  } catch {
    // Rien à retenir.
  }
  return true;
}

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const END = logoFrame(LOGO_DURATION);

/** Attributs du SVG qui changent, par élément (`data-part`). Le rendu serveur donne le logo terminé. */
const attributes = (f: LogoFrame) =>
  ({
    shadow: { opacity: f.shadow.opacity, rx: f.shadow.rx },
    m: { transform: `translate(${f.m.x} 0)`, opacity: f.m.opacity },
    ink: { width: f.inkWidth },
    lines: { opacity: f.lines },
    cut: { x: f.cutX },
    ball: f.ball,
    fill: { fillOpacity: f.fill },
    rim: { d: f.rim },
    loops: { d: f.loops.d, strokeWidth: f.loops.width },
    seams: { d: f.seams },
    shine: { transform: `translate(${f.shine.x} 0) skewX(-18)`, opacity: f.shine.opacity },
  }) as const;
const ATTRIBUTE_NAMES: Record<string, string> = { fillOpacity: "fill-opacity", strokeWidth: "stroke-width" };

/** Logo BM animé, en haut de la page d'accueil. Le toucher le rejoue. */
export function AnimatedLogo() {
  const root = useRef<SVGSVGElement>(null);
  const request = useRef(0);
  const id = useId();
  const end = attributes(END);
  const url = (name: string) => `url(#${id}${name})`;

  const show = useCallback((time: number) => {
    for (const [part, values] of Object.entries(attributes(logoFrame(time)))) {
      const element = root.current?.querySelector(`[data-part="${part}"]`);
      for (const [name, value] of Object.entries(values)) element?.setAttribute(ATTRIBUTE_NAMES[name] ?? name, String(value));
    }
  }, []);

  const play = useCallback(() => {
    cancelAnimationFrame(request.current);
    if (reducedMotion()) return show(LOGO_DURATION);
    const start = performance.now();
    const step = (now: number) => {
      const time = Math.max(0, now - start) / 1000;
      show(time);
      if (time < LOGO_DURATION) request.current = requestAnimationFrame(step);
    };
    show(0);
    request.current = requestAnimationFrame(step);
  }, [show]);

  useEffect(() => {
    if (!reducedMotion() && performance.now() < LATEST_START_MS && firstPlay()) play();
    root.current?.setAttribute("data-ready", "true");
    return () => cancelAnimationFrame(request.current);
  }, [play]);

  return (
    <button type="button" onClick={play} aria-label="Rejouer l'animation du logo" className="mx-auto block w-full max-w-[780px] cursor-pointer rounded-[var(--radius-xl)]">
      <svg ref={root} viewBox="-107 0 1240 850" aria-hidden className={styles.logo}>
        <defs>
          <clipPath id={`${id}ink`}><rect data-part="ink" x={80} y={200} height={640} {...end.ink} /></clipPath>
          <clipPath id={`${id}cut`}><rect data-part="cut" y={-1200} width={1500} height={2400} {...end.cut} /></clipPath>
          <clipPath id={`${id}m`}><path d={LOGO_PATHS.behindB} /></clipPath>
          <clipPath id={`${id}all`}>{[LOGO_PATHS.b, LOGO_PATHS.m, ...LOGO_PATHS.lines].map((d) => <path key={d} d={d} />)}</clipPath>
          <linearGradient id={`${id}light`}>
            {([[0, 0], [0.38, 0.16], [0.5, 0.78], [0.62, 0.16], [1, 0]] as const).map(([offset, opacity]) => <stop key={offset} offset={offset} stopColor="#fff" stopOpacity={opacity} />)}
          </linearGradient>
        </defs>
        <ellipse data-part="shadow" cx={BALL_CENTER.x} cy={822} ry={9} {...end.shadow} />
        <g clipPath={url("m")}><path data-part="m" d={LOGO_PATHS.m} fill={INK} {...end.m} /></g>
        <g clipPath={url("ink")}><path d={LOGO_PATHS.b} fill={INK} /></g>
        <g data-part="lines" fill={ORANGE} {...end.lines}>{LOGO_PATHS.lines.map((d) => <path key={d} d={d} />)}</g>
        <g clipPath={url("cut")}>
          <g data-part="ball" fill="none" stroke={ORANGE} strokeLinejoin="round" strokeWidth={33} {...end.ball}>
            <circle data-part="fill" r={260} fill={ORANGE} stroke="none" {...end.fill} />
            <path data-part="rim" {...end.rim} />
            <path data-part="loops" strokeLinecap="round" {...end.loops} />
            <path data-part="seams" {...end.seams} />
          </g>
        </g>
        <g clipPath={url("all")}><rect data-part="shine" y={250} width={330} height={530} fill={url("light")} {...end.shine} /></g>
      </svg>
    </button>
  );
}
