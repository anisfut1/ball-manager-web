/**
 * Logo BM animé (plan 32) : un ballon rebondit, s'arrête, ses traits deviennent ceux du B, puis le M sort de derrière.
 * Calcul pur : `logoFrame(t)` donne l'image à l'instant `t` (secondes), sans DOM ni état. `LogoFrame` va tel quel dans le SVG.
 */
export const LOGO_DURATION = 4.15;

/** Tracés du logo, dans le repère de l'icône d'origine (1024 × 1024). */
export const LOGO_PATHS = {
  b: "M90 285H432C482 285 517 330 517 380C517 424 490 463 447 485C515 487 567 545 567 612C567 684 510 738 440 738H90V681C175 662 285 628 288 547C222 550 158 588 90 620V448H222C196 414 160 379 90 366Z",
  m: "M512 285H566L691 465L816 285H935V738H812V523L691 691L574 528C558 505 540 487 512 472C536 450 548 418 548 380C548 340 536 310 512 285Z",
  lines: [
    "M196 290C330 318 454 425 454 560C454 640 415 702 370 738H341C392 690 419 625 418 550C417 455 330 345 196 290Z",
    "M147 380C240 392 331 480 331 590C331 655 296 708 248 738H196C255 708 292 655 292 590C292 540 280 500 246 468C226 449 180 418 147 380Z",
    "M90 523C160 502 235 484 320 482Q380 480 432 480V517H330C240 517 165 530 90 552Z",
  ],
  /** Tout ce qui est à droite du B : le M n'apparaît que là, comme s'il en sortait. */
  behindB: "M512 150V285C536 310 548 340 548 380C548 420 536 452 512 472C540 487 558 505 574 528L600 900H1300V150Z",
} as const;

export interface LogoFrame {
  ball: { transform: string; opacity: number };
  /** Intérieur du ballon, à peine teinté. */
  fill: number;
  /** Partie du bord qui n'est pas dans le logo : elle se retire. */
  rim: string;
  /** Les deux courbes latérales du ballon, qui ne sont pas dans le logo : elles s'affinent. */
  loops: { d: string; width: number };
  /** Le bord droit, un méridien et l'équateur : les trois traits du logo. */
  seams: { d: string; round: boolean };
  shadow: { opacity: number; rx: number };
  /** Tout ce qui dépasse à gauche du B est coupé à partir d'ici. */
  cutX: number;
  inkWidth: number;
  /** Traits définitifs du logo, posés sur ceux du ballon à la fin. */
  lines: number;
  m: { x: number; opacity: number };
  shine: { x: number; opacity: number };
}

type Point = readonly [number, number];
type Point3 = readonly [number, number, number];

const RADIUS = 260;
export const BALL_CENTER = { x: 177, y: 549 } as const;
const STEPS = 48;

const clamp = (x: number) => Math.max(0, Math.min(1, x));
const span = (t: number, from: number, to: number) => clamp((t - from) / (to - from));
const inOut = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);
const out = (x: number) => 1 - (1 - x) ** 4;
const spring = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.exp(-6.2 * x) * Math.cos(8.2 * x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const range = <T>(count: number, make: (ratio: number) => T): T[] => Array.from({ length: count + 1 }, (_, i) => make(i / count));
const toPath = (points: readonly Point[]) => points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");

/** Lignes d'un vrai ballon de basket : équateur, méridien et deux courbes latérales, sur une sphère de rayon 1. */
const EQUATOR = (a: number): Point3 => [Math.sin(a), 0, Math.cos(a)];
const MERIDIAN = (a: number): Point3 => [0, Math.sin(a), Math.cos(a)];
const side = (sign: 1 | -1) => (a: number): Point3 => {
  const x = sign * (0.62 + 0.12 * Math.cos(2 * a));
  const [y, z] = [0.784 * Math.cos(a), 0.784 * Math.sin(a)];
  const length = Math.hypot(x, y, z);
  return [x / length, y / length, z / length];
};
const turn = (line: (a: number) => Point3) => range(72, (r) => line(r * 2 * Math.PI));
const MAIN_LINES = [turn(EQUATOR), turn(MERIDIAN)];
const SIDE_LINES = [turn(side(1)), turn(side(-1))];

/** Position du ballon à l'arrêt : celle où ses traits sont au plus près de ceux du logo. */
const REST = { yaw: 0.54, tilt: 0.17, roll: -0.1 };

function projector({ yaw, tilt, roll }: typeof REST) {
  const [cy, sy, ct, st, cr, sr] = [Math.cos(yaw), Math.sin(yaw), Math.cos(tilt), Math.sin(tilt), Math.cos(roll), Math.sin(roll)];
  const scale = RADIUS * 0.985;
  return ([x, y, z]: Point3): Point3 => {
    const [x1, z1] = [x * cy + z * sy, z * cy - x * sy];
    const [y1, depth] = [y * ct - z1 * st, y * st + z1 * ct];
    return [(x1 * cr - y1 * sr) * scale, (x1 * sr + y1 * cr) * scale, depth];
  };
}

/** Moitié visible seulement : la ligne s'interrompt quand elle passe derrière le ballon. */
function visible(lines: readonly (readonly Point3[])[], project: (p: Point3) => Point3): string {
  let d = "";
  for (const line of lines) {
    let drawing = false;
    for (const point of line) {
      const [x, y, depth] = project(point);
      if (depth >= 0.02) d += `${drawing ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
      drawing = depth >= 0.02;
    }
  }
  return d;
}

const arc = (from: number, to: number): Point[] => range(STEPS, (r) => [RADIUS * Math.cos(lerp(from, to, r)), RADIUS * Math.sin(lerp(from, to, r))]);
/** Bord droit du ballon : la grande courbe du logo. */
const RIM = { from: -1.497, to: 0.813 };

/** `count + 1` points à égale distance le long d'une suite de courbes de Bézier cubiques, dans le repère du ballon. */
function alongCurves(curves: readonly (readonly [Point, Point, Point, Point])[]): Point[] {
  const dense = curves.flatMap(([a, b, c, d]) =>
    range(60, (r): Point => {
      const [k, l, m, n] = [(1 - r) ** 3, 3 * r * (1 - r) ** 2, 3 * r ** 2 * (1 - r), r ** 3];
      return [k * a[0] + l * b[0] + m * c[0] + n * d[0] - BALL_CENTER.x, k * a[1] + l * b[1] + m * c[1] + n * d[1] - BALL_CENTER.y];
    }),
  );
  const lengths = [0];
  for (let i = 1; i < dense.length; i++) lengths.push(lengths[i - 1]! + Math.hypot(dense[i]![0] - dense[i - 1]![0], dense[i]![1] - dense[i - 1]![1]));
  return range(STEPS, (r) => dense[Math.max(0, lengths.findIndex((length) => length >= r * lengths.at(-1)! - 1e-6))]!);
}

/** Axes des trois traits du logo, dans l'ordre : bord, méridien, équateur. */
const TARGETS = [
  alongCurves([[[196, 290], [330, 335], [436, 440], [436, 556]], [[436, 556], [436, 640], [404, 700], [355, 738]]]),
  alongCurves([[[147, 380], [225, 408], [312, 490], [312, 590]], [[312, 590], [312, 657], [276, 710], [222, 738]]]),
  alongCurves([[[90, 537.5], [165, 516], [240, 500.5], [320, 499.5]], [[320, 499.5], [358, 499.5], [396, 499.5], [434, 499.5]]]),
];

/** Partie visible d'une ligne à l'arrêt, parcourue de gauche à droite (`axis` 0) ou de haut en bas (1). */
function visibleHalf(line: (a: number) => Point3, axis: 0 | 1): Point[] {
  const project = projector(REST);
  const points = range(359, (r) => project(line(r * (359 / 360) * 2 * Math.PI))).filter(([, , depth]) => depth >= 0);
  points.sort((a, b) => a[axis] - b[axis]);
  return range(STEPS, (r): Point => {
    const [x, y] = points[Math.round(r * (points.length - 1))]!;
    return [x, y];
  });
}
const STARTS = [arc(RIM.from, RIM.to), visibleHalf(MERIDIAN, 1), visibleHalf(EQUATOR, 0)];

/** Instants où le ballon touche le sol, et de combien il s'écrase. */
const LANDINGS = [[0.42, 0.16], [1, 0.09], [1.36, 0.04]] as const;
const BOUNCES = [[0.42, 1, 0.34], [1, 1.36, 0.12]] as const;

function height(t: number): number {
  if (t < LANDINGS[0][0]) return -900 * (1 - (t / LANDINGS[0][0]) ** 2);
  const bounce = BOUNCES.find(([from, to]) => t >= from && t < to);
  if (!bounce) return 0;
  const u = (t - bounce[0]) / (bounce[1] - bounce[0]);
  return -4 * bounce[2] * 560 * u * (1 - u);
}

export function logoFrame(time: number): LogoFrame {
  const t = Math.max(0, Math.min(LOGO_DURATION, time));
  const y = height(t);
  const squash = Math.max(...LANDINGS.map(([at, depth]) => Math.sin(span(t, at - 0.02, at + 0.13) * Math.PI) * depth));
  const spin = 1 - out(span(t, 0, 1.66));
  const still = t >= 1.62;
  const project = projector(still ? REST : { yaw: REST.yaw - 9.6 * spin, tilt: REST.tilt + 0.55 * spin, roll: REST.roll - 0.7 * spin });
  const gone = inOut(span(t, 1.62, 1.9));
  const morph = inOut(span(t, 1.7, 2.12));
  const cut = inOut(span(t, 1.7, 2.08));
  const lines = span(t, 2.12, 2.24);
  const near = clamp(1 + y / 700);
  const sweep = span(t, 3.08, 4.08);

  return {
    ball: { transform: `translate(${BALL_CENTER.x} ${(BALL_CENTER.y + y + RADIUS * squash).toFixed(1)}) scale(${(1 + squash * 0.7).toFixed(3)} ${(1 - squash).toFixed(3)})`, opacity: 1 - lines },
    fill: 0.1 * (1 - cut),
    rim: gone >= 1 ? "" : toPath(arc(RIM.to, lerp(RIM.from + 2 * Math.PI, RIM.to, gone))),
    loops: { d: gone >= 1 ? "" : visible(SIDE_LINES, project), width: 32 * (1 - gone) },
    seams: {
      d: still
        ? STARTS.map((start, n) => toPath(start.map(([x, py], i) => [lerp(x, TARGETS[n]![i]![0], morph), lerp(py, TARGETS[n]![i]![1], morph)]))).join("")
        : visible(MAIN_LINES, project) + toPath(STARTS[0]!),
      round: morph < 0.1,
    },
    shadow: { opacity: 0.16 * near * (1 - span(t, 1.75, 2.1)), rx: 60 + 130 * near },
    cutX: lerp(-300, 90, cut),
    inkWidth: 500 * inOut(span(t, 1.78, 2.42)),
    lines,
    m: { x: -470 * (1 - spring(span(t, 2.22, 3.2))), opacity: t > 2.22 ? 1 : 0 },
    shine: { x: lerp(-330, 990, sweep < 0.5 ? 2 * sweep ** 2 : 1 - (-2 * sweep + 2) ** 2 / 2), opacity: sweep > 0 && sweep < 1 ? 1 : 0 },
  };
}
