import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { PLATFORM_NAME } from "@/config/site";
import type { PublicClubDto } from "@/lib/api/publicTables";
import { contrastRatio, deriveClubAccent, monogram } from "@/lib/ui/accent";
import type { MatchOutcome } from "@/features/matches/match-display";
import { drawable, fitText, type FittedText } from "./share-fit";
import { loadShareLogo } from "./share-logo";
import { SHARE_IMAGE_SIZE } from "./share-metadata";
import { SHARE_CACHE, SHARE_CACHE_INCOMPLETE } from "./share-response";
import type { MatchShare, ShareSide, TeamShare } from "./share-text";

/**
 * Images d'un lien partagé : le tableau d'affichage de la fiche match
 * (Scoreboard.tsx, design-system/scsb/MASTER.md), dessiné par `next/og`. Que
 * du flexbox et des styles en ligne : ni Tailwind, ni composant du site, ni
 * police variable (fichiers réduits au latin dans `fonts/`). Couleurs : celles
 * des tokens `--success` et `--danger` de globals.css (fonds nuit gardés ici jusqu'à l'étape 5 du plan 38).
 */
const NIGHT = "#0a1022";
const NIGHT_RAISED = "#141c33";
const LINE = "#232c47";
const MUTED = "#9aa6c1";
const DIM = "#6f7b98";
const OUTCOMES = { win: { letter: "V", background: "#16794a" }, loss: { letter: "D", background: "#c2331f" }, draw: { letter: "N", background: DIM } } as const satisfies Record<MatchOutcome, { letter: string; background: string }>;

/** Corps, corps gras, chiffres du tableau, noms d'équipe en capitales étroites. */
const FONTS = { text: "Texte", bold: "Gras", numbers: "Chiffres", caps: "Capitales" } as const;

let assets: Promise<{ fonts: { name: string; data: Buffer }[]; mark: string }> | null = null;
/** Polices et marque, lues une fois par instance ; une lecture ratée n'est pas gardée. */
const loadAssets = () =>
  (assets ??= (async () => {
    const root = process.cwd();
    const [text, bold, numbers, caps, mark] = await Promise.all([
      readFile(join(root, "src/features/share/fonts/archivo-500.ttf")),
      readFile(join(root, "src/features/share/fonts/archivo-700.ttf")),
      readFile(join(root, "src/features/share/fonts/archivo-condensed-600.ttf")),
      readFile(join(root, "src/features/share/fonts/archivo-condensed-800.ttf")),
      readFile(join(root, "src/components/brand/ball-manager-mark.png")),
    ]);
    return {
      fonts: [
        { name: FONTS.text, data: text },
        { name: FONTS.bold, data: bold },
        { name: FONTS.numbers, data: numbers },
        { name: FONTS.caps, data: caps },
      ],
      mark: `data:image/png;base64,${mark.toString("base64")}`,
    };
  })().catch((error: unknown) => {
    assets = null;
    throw error;
  }));

type Club = Pick<PublicClubDto, "name" | "logoUrl" | "accentColor">;
type LogoSource = string | null;
/** Interligne des noms d'équipe. */
const NAME_LINE = 1.05;

const upper = (text: string) => text.toLocaleUpperCase("fr");
/** Couleur du club, ou blanc si elle se perdrait sur le fond nuit. */
const lineColor = (club: Club) => {
  const { accent } = deriveClubAccent(club.accentColor);
  return contrastRatio(accent, NIGHT) < 2 ? "#ffffff" : accent;
};

function Picture({ src, size }: { src: string; size: number }) {
  // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text -- dessiné par next/og, jamais du HTML
  return <img src={src} width={size} height={size} style={{ objectFit: "contain" }} />;
}

/**
 * Logo sur tuile blanche. S'il manque : pour NOTRE club, la marque Ball Manager
 * (demande du club, 2026-12-27) ; pour un adversaire, ses initiales, car notre
 * marque le ferait passer pour nous.
 */
function Tile({ logo, side, size, mark }: { logo: LogoSource; side: Pick<ShareSide, "name" | "isClub">; size: number; mark: string }) {
  const box = { width: size, height: size, borderRadius: size / 5, display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" };
  if (logo)
    return (
      <div style={{ ...box, background: "#ffffff" }}>
        <Picture src={logo} size={Math.round(size * 0.8)} />
      </div>
    );
  if (side.isClub)
    return (
      <div style={{ ...box, border: `2px solid ${LINE}` }}>
        <Picture src={mark} size={size - 4} />
      </div>
    );
  return <div style={{ ...box, background: NIGHT_RAISED, border: `2px solid ${LINE}`, fontFamily: FONTS.caps, fontSize: size * 0.46 }}>{monogram(drawable(side.name))}</div>;
}

function Signature({ mark }: { mark: string }) {
  return (
    <div style={{ display: "flex", flexShrink: 0, alignItems: "center", color: MUTED, fontSize: 28 }}>
      Propulsé par
      <div style={{ marginLeft: 14, marginRight: 14, color: "#ffffff", fontFamily: FONTS.bold, fontSize: 36 }}>{PLATFORM_NAME}</div>
      <div style={{ display: "flex", width: 62, height: 62, borderRadius: 13, overflow: "hidden", border: `2px solid ${LINE}` }}>
        <Picture src={mark} size={58} />
      </div>
    </div>
  );
}

/** Bandeau haut, contenu, bandeau bas. Sans date, la signature est centrée. */
function Board({ top, day, venue, mark, children }: { top: string; day?: string; venue?: string | null; mark: string; children: React.ReactNode }) {
  const heading = fitText(top, { width: 1100, max: 34, min: 26 });
  const place = venue ? fitText(venue, { width: 600, max: 28, min: 24 }) : null;
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: NIGHT, color: "#ffffff", fontFamily: FONTS.text }}>
      <div style={{ height: 88, display: "flex", alignItems: "center", justifyContent: "center", borderBottom: `2px solid ${LINE}`, color: MUTED, fontSize: heading.fontSize }}>{heading.text}</div>
      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>{children}</div>
      <div style={{ height: 112, display: "flex", alignItems: "center", justifyContent: day ? "space-between" : "center", paddingLeft: 44, paddingRight: 44, borderTop: `2px solid ${LINE}` }}>
        {day ? (
          <div style={{ display: "flex", flexDirection: "column", maxWidth: 600 }}>
            <div style={{ fontSize: place ? 32 : 36 }}>{day}</div>
            {place ? <div style={{ marginTop: 4, color: MUTED, fontSize: place.fontSize, whiteSpace: "nowrap" }}>{place.text}</div> : null}
          </div>
        ) : null}
        <Signature mark={mark} />
      </div>
    </div>
  );
}

/**
 * Dessine l'image en entier avant de répondre. Un logo abîmé fait échouer tout
 * le dessin : on recommence sans lui, puis sans aucun. Les nombres passent par
 * `String()` : `next/og` ne dessine que du texte.
 */
async function draw(element: (logos: LogoSource[], mark: string) => React.ReactElement, logoUrls: (string | null)[]): Promise<Response> {
  const [{ fonts, mark }, ...logos] = await Promise.all([loadAssets(), ...logoUrls.map(loadShareLogo)]);
  const png = (used: LogoSource[]) => new ImageResponse(element(used, mark), { ...SHARE_IMAGE_SIZE, fonts }).arrayBuffer();
  const attempts = [logos, ...(logos.length > 1 ? logos.map((_, broken) => logos.map((logo, index) => (index === broken ? null : logo))) : []), logos.map(() => null)];
  let failure: unknown;
  for (const used of attempts) {
    try {
      const body = await png(used);
      const complete = used.every((logo, index) => logo !== null || !logoUrls[index]);
      return new Response(body, { headers: { "Content-Type": "image/png", ...(complete ? SHARE_CACHE : SHARE_CACHE_INCOMPLETE) } });
    } catch (error) {
      failure = error;
    }
  }
  throw failure;
}

/** Grand titre à côté du logo du club : le club lui-même ou une de ses équipes. */
function Heading({ club, title, lines, logo, mark, children }: { club: Club; title: string; lines: number; logo: LogoSource; mark: string; children: React.ReactNode }) {
  const heading = fitText(upper(title), { width: 780, max: 118, min: 50, lines, condensed: true });
  return (
    <div style={{ display: "flex", alignItems: "center" }}>
      <Tile logo={logo} side={{ name: club.name, isClub: true }} size={260} mark={mark} />
      <div style={{ display: "flex", flexDirection: "column", maxWidth: 780, marginLeft: 56 }}>
        <div style={{ fontFamily: FONTS.caps, fontSize: heading.fontSize, lineHeight: 1.05 }}>{heading.text}</div>
        {children}
      </div>
    </div>
  );
}

export async function clubImage(club: Club): Promise<Response> {
  return draw(
    ([logo = null], mark) => (
      <Board top="Matchs, résultats et classements" mark={mark}>
        <Heading club={club} title={club.name} lines={3} logo={logo} mark={mark}>
          <div style={{ width: 110, height: 10, borderRadius: 9, marginTop: 26, background: lineColor(club) }} />
        </Heading>
      </Board>
    ),
    [club.logoUrl],
  );
}

export async function teamImage(club: Club, team: TeamShare): Promise<Response> {
  return draw(
    ([logo = null], mark) => (
      <Board top={club.name} mark={mark}>
        <Heading club={club} title={team.name} lines={2} logo={logo} mark={mark}>
          <div style={{ display: "flex", alignItems: "baseline", marginTop: 14 }}>
            {team.record.map(({ count, word }, index) => (
              <div key={word} style={{ display: "flex", alignItems: "baseline", marginRight: 34, color: MUTED, fontSize: 36 }}>
                <div style={{ marginRight: 14, color: index === 0 ? "#ffffff" : DIM, fontFamily: FONTS.numbers, fontSize: 74 }}>{String(count)}</div>
                {word}
              </div>
            ))}
          </div>
          <div style={{ display: "flex", marginTop: 18 }}>
            {team.form.map((outcome, index) => (
              <div key={index} style={{ width: 60, height: 60, borderRadius: 30, marginRight: 12, display: "flex", alignItems: "center", justifyContent: "center", background: OUTCOMES[outcome].background, fontFamily: FONTS.bold, fontSize: 28 }}>
                {OUTCOMES[outcome].letter}
              </div>
            ))}
          </div>
        </Heading>
      </Board>
    ),
    [club.logoUrl],
  );
}

export async function matchImage(club: Club, share: MatchShare): Promise<Response> {
  const { score } = share;
  const line = lineColor(club);
  const lead = score ? { home: score.home >= score.away, away: score.away >= score.home } : { home: true, away: true };
  const fitName = (side: ShareSide) => fitText(upper(side.name), { width: 370, max: 46, min: 28, lines: 2, condensed: true });
  const names = { home: fitName(share.home), away: fitName(share.away) };
  // Même hauteur des deux côtés : les logos restent alignés.
  const nameHeight = Math.ceil(Math.max(...[names.home, names.away].map((name) => name.lines * name.fontSize * NAME_LINE)));
  const isWord = share.center.length > "14:00".length;

  const column = (side: ShareSide, name: FittedText, logo: LogoSource, leading: boolean, mark: string) => (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 370 }}>
      <Tile logo={logo} side={side} size={180} mark={mark} />
      <div style={{ display: "flex", justifyContent: "center", height: nameHeight, marginTop: 22, color: leading ? "#ffffff" : MUTED, fontFamily: FONTS.caps, fontSize: name.fontSize, lineHeight: NAME_LINE, textAlign: "center" }}>
        {name.text}
      </div>
    </div>
  );
  // Le trait sous le score gagnant, comme sur le tableau de la fiche match.
  const points = (value: number, leading: boolean) => (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
      <div style={{ color: leading ? "#ffffff" : DIM, fontFamily: FONTS.numbers, fontSize: 150, lineHeight: 1 }}>{String(value)}</div>
      <div style={{ width: 74, height: 9, borderRadius: 9, marginTop: 14, background: leading ? line : NIGHT }} />
    </div>
  );

  return draw(
    ([home = null, away = null], mark) => (
      <Board top={share.context} day={share.day} venue={share.venue} mark={mark}>
        <div style={{ display: "flex", alignItems: "flex-start" }}>
          {column(share.home, names.home, home, lead.home, mark)}
          <div style={{ display: "flex", width: 400, justifyContent: "center", marginTop: 20 }}>
            {score ? (
              <div style={{ display: "flex" }}>
                {points(score.home, lead.home)}
                <div style={{ marginLeft: 20, marginRight: 20, marginTop: 26, color: DIM, fontFamily: FONTS.numbers, fontSize: 80 }}>:</div>
                {points(score.away, lead.away)}
              </div>
            ) : (
              <div style={{ fontFamily: FONTS.numbers, fontSize: isWord ? 96 : 140, lineHeight: isWord ? 1.5 : 1 }}>{share.center}</div>
            )}
          </div>
          {column(share.away, names.away, away, lead.away, mark)}
        </div>
      </Board>
    ),
    [share.home.logoUrl, share.away.logoUrl],
  );
}
