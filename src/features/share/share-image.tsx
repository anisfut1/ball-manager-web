import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { PLATFORM_NAME } from "@/config/site";
import type { PublicClubDto } from "@/lib/api/publicTables";
import { monogram } from "@/lib/ui/accent";
import type { MatchOutcome } from "@/features/matches/match-display";
import { drawable, fitText, type FittedText } from "./share-fit";
import { loadShareLogo } from "./share-logo";
import { SHARE_IMAGE_SIZE } from "./share-metadata";
import { SHARE_CACHE, SHARE_CACHE_INCOMPLETE } from "./share-response";
import type { MatchShare, ShareSide, TeamShare } from "./share-text";

/**
 * Images d'un lien partagé (plan 40) : le clair du site, dessiné par `next/og`. Que du flexbox et des styles en ligne :
 * ni Tailwind, ni composant du site, ni police variable (Inter réduite au latin dans `fonts/`). Mêmes règles que les
 * écrans : le club qui reçoit à gauche, le perdant en gris, une victoire en noir.
 */
const INK = "#1c1c1e";
const MUTED = "#63636a";
const FAINT = "#b5b5bd";
const BACKGROUND = "linear-gradient(#fbfbfd, #ececf0)";
const TIGHT = "-0.04em";
const OUTCOMES = { win: { letter: "V", background: INK, color: "#ffffff" }, loss: { letter: "D", background: "#dcdce2", color: MUTED }, draw: { letter: "N", background: "#dcdce2", color: MUTED } } as const satisfies Record<MatchOutcome, { letter: string; background: string; color: string }>;

const FONTS = { text: "Texte", bold: "Gras" } as const;

let assets: Promise<{ fonts: { name: string; data: Buffer }[]; mark: string }> | null = null;
/** Polices et marque, lues une fois par instance ; une lecture ratée n'est pas gardée. */
const loadAssets = () =>
  (assets ??= (async () => {
    const root = process.cwd();
    const [text, bold, mark] = await Promise.all([
      readFile(join(root, "src/features/share/fonts/inter-500.ttf")),
      readFile(join(root, "src/features/share/fonts/inter-600.ttf")),
      readFile(join(root, "src/components/brand/ball-manager-mark.png")),
    ]);
    return {
      fonts: [
        { name: FONTS.text, data: text },
        { name: FONTS.bold, data: bold },
      ],
      mark: `data:image/png;base64,${mark.toString("base64")}`,
    };
  })().catch((error: unknown) => {
    assets = null;
    throw error;
  }));

type Club = Pick<PublicClubDto, "name" | "logoUrl">;
type LogoSource = string | null;
/** Interligne des noms. */
const NAME_LINE = 1.1;

function Picture({ src, size }: { src: string; size: number }) {
  // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text -- dessiné par next/og, jamais du HTML
  return <img src={src} width={size} height={size} style={{ objectFit: "contain" }} />;
}

/**
 * Blason dans un rond blanc. S'il manque : pour NOTRE club, la marque Ball Manager
 * (demande du club, 2026-12-27) ; pour un adversaire, ses initiales, car notre
 * marque le ferait passer pour nous.
 */
function Crest({ logo, side, size, mark }: { logo: LogoSource; side: Pick<ShareSide, "name" | "isClub">; size: number; mark: string }) {
  const box = { width: size, height: size, borderRadius: size / 2, display: "flex", flexShrink: 0, alignItems: "center", justifyContent: "center", overflow: "hidden", border: "2px solid #ececf0" };
  if (logo)
    return (
      <div style={{ ...box, background: "#ffffff" }}>
        <Picture src={logo} size={Math.round(size * 0.66)} />
      </div>
    );
  if (side.isClub)
    return (
      <div style={{ ...box, borderRadius: size / 4.4 }}>
        <Picture src={mark} size={size} />
      </div>
    );
  return <div style={{ ...box, background: "#ffffff", color: MUTED, fontFamily: FONTS.bold, fontSize: size * 0.3 }}>{monogram(drawable(side.name))}</div>;
}

/** Compétition en haut, contenu, puis le jour ou le gymnase ; la signature est toujours au même coin. */
function Board({ top, foot, footNote, mark, children }: { top?: string; /** En bas à gauche, et sa précision en gris. */ foot?: string | null; footNote?: string | null; mark: string; children: React.ReactNode }) {
  const heading = top ? fitText(top, { width: 1080, max: 30, min: 24 }) : null;
  const note = footNote ? fitText(footNote, { width: 700, max: 27, min: 23 }) : null;
  const place = foot ? fitText(foot, { width: 700, max: 30, min: 24 }) : null;
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", backgroundImage: BACKGROUND, color: INK, fontFamily: FONTS.text }}>
      <div style={{ height: 92, display: "flex", alignItems: "flex-end", justifyContent: "center", color: MUTED, fontSize: heading?.fontSize ?? 24 }}>{heading?.text ?? ""}</div>
      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>{children}</div>
      <div style={{ height: 116, display: "flex", alignItems: "center", justifyContent: "space-between", paddingLeft: 48, paddingRight: 48 }}>
        <div style={{ display: "flex", flexDirection: "column", maxWidth: 720 }}>
          {place ? <div style={{ fontSize: place.fontSize, whiteSpace: "nowrap" }}>{place.text}</div> : null}
          {note ? <div style={{ marginTop: 2, color: MUTED, fontSize: note.fontSize, whiteSpace: "nowrap" }}>{note.text}</div> : null}
        </div>
        <div style={{ display: "flex", flexShrink: 0, alignItems: "center", color: MUTED, fontSize: 27 }}>
          <div style={{ marginRight: 16 }}>{PLATFORM_NAME}</div>
          <div style={{ display: "flex", width: 56, height: 56, borderRadius: 13, overflow: "hidden" }}>
            <Picture src={mark} size={56} />
          </div>
        </div>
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

/** Grand titre à côté du blason : le club lui-même ou une de ses équipes. */
function Heading({ club, title, max, lines, logo, mark, above, children }: { club: Club; title: string; max: number; lines: number; logo: LogoSource; mark: string; above?: string; children: React.ReactNode }) {
  const heading = fitText(title, { width: 760, max, min: 44, lines });
  const over = above ? fitText(above, { width: 760, max: 32, min: 26 }) : null;
  return (
    <div style={{ display: "flex", alignItems: "center" }}>
      <Crest logo={logo} side={{ name: club.name, isClub: true }} size={220} mark={mark} />
      <div style={{ display: "flex", flexDirection: "column", maxWidth: 780, marginLeft: 60 }}>
        {over ? <div style={{ marginBottom: 4, color: MUTED, fontSize: over.fontSize }}>{over.text}</div> : null}
        <div style={{ fontFamily: FONTS.bold, fontSize: heading.fontSize, lineHeight: 1.08, letterSpacing: TIGHT, textWrap: "balance" }}>{heading.text}</div>
        {children}
      </div>
    </div>
  );
}

export async function clubImage(club: Club): Promise<Response> {
  return draw(
    ([logo = null], mark) => (
      <Board mark={mark}>
        <Heading club={club} title={club.name} max={88} lines={3} logo={logo} mark={mark}>
          <div style={{ marginTop: 20, color: MUTED, fontSize: 34 }}>Matchs, résultats et classements</div>
        </Heading>
      </Board>
    ),
    [club.logoUrl],
  );
}

export async function teamImage(club: Club, team: TeamShare): Promise<Response> {
  return draw(
    ([logo = null], mark) => (
      <Board mark={mark}>
        <Heading club={club} above={club.name} title={team.name} max={110} lines={2} logo={logo} mark={mark}>
          {team.record.length ? (
            <div style={{ display: "flex", alignItems: "baseline", marginTop: 18 }}>
              {team.record.map(({ count, word }) => (
                <div key={word} style={{ display: "flex", alignItems: "baseline", marginRight: 34, color: MUTED, fontSize: 36 }}>
                  <div style={{ marginRight: 12, color: INK, fontFamily: FONTS.bold }}>{String(count)}</div>
                  {word}
                </div>
              ))}
            </div>
          ) : null}
          {team.form.length ? (
            <div style={{ display: "flex", marginTop: 24 }}>
              {team.form.map((outcome, index) => (
                <div key={index} style={{ width: 58, height: 58, borderRadius: 29, marginRight: 12, display: "flex", alignItems: "center", justifyContent: "center", background: OUTCOMES[outcome].background, color: OUTCOMES[outcome].color, fontFamily: FONTS.bold, fontSize: 25 }}>
                  {OUTCOMES[outcome].letter}
                </div>
              ))}
            </div>
          ) : null}
        </Heading>
      </Board>
    ),
    [club.logoUrl],
  );
}

export async function matchImage(club: Club, share: MatchShare): Promise<Response> {
  const { score } = share;
  const lead = score ? { home: score.home >= score.away, away: score.away >= score.home } : { home: true, away: true };
  const fitName = (side: ShareSide) => fitText(side.name, { width: 350, max: 40, min: 25, lines: 3 });
  const names = { home: fitName(share.home), away: fitName(share.away) };
  // Même hauteur des deux côtés : les blasons restent alignés.
  const nameHeight = Math.ceil(Math.max(...[names.home, names.away].map((name) => name.lines * name.fontSize * NAME_LINE)));
  const isWord = share.center.length > "14:00".length;
  // Trois chiffres d'un côté : le score reste entre les deux blasons.
  const digits = score && Math.max(score.home, score.away) > 99 ? 104 : 128;

  const column = (side: ShareSide, name: FittedText, logo: LogoSource, leading: boolean, mark: string) => (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 360 }}>
      <Crest logo={logo} side={side} size={168} mark={mark} />
      <div style={{ display: "flex", justifyContent: "center", height: nameHeight, marginTop: 22, color: leading ? INK : MUTED, fontFamily: FONTS.bold, fontSize: name.fontSize, lineHeight: NAME_LINE, letterSpacing: "-0.03em", textAlign: "center", textWrap: "balance" }}>{name.text}</div>
    </div>
  );
  const points = (value: number, leading: boolean) => <div style={{ color: leading ? INK : MUTED }}>{String(value)}</div>;

  return draw(
    ([home = null, away = null], mark) => (
      <Board top={share.context} foot={score ? share.day : (share.venue ?? share.place)} footNote={score ? share.venue : share.venue ? share.place : null} mark={mark}>
        <div style={{ display: "flex", alignItems: "flex-start" }}>
          {column(share.home, names.home, home, lead.home, mark)}
          <div style={{ display: "flex", flexDirection: "column", width: 420, marginTop: 14, alignItems: "center", fontFamily: FONTS.bold, letterSpacing: TIGHT }}>
            {score ? (
              <div style={{ display: "flex", alignItems: "center", fontSize: digits, lineHeight: 1 }}>
                {points(score.home, lead.home)}
                <div style={{ marginLeft: 18, marginRight: 18, marginBottom: 14, color: FAINT, fontSize: digits * 0.7 }}>:</div>
                {points(score.away, lead.away)}
              </div>
            ) : (
              <div style={{ display: "flex", height: 128, alignItems: "center", fontSize: isWord ? 78 : 128, lineHeight: 1 }}>{share.center}</div>
            )}
            <div style={{ marginTop: 18, color: MUTED, fontFamily: FONTS.text, fontSize: 30, letterSpacing: 0 }}>{score ? "Terminé" : share.day}</div>
          </div>
          {column(share.away, names.away, away, lead.away, mark)}
        </div>
      </Board>
    ),
    [share.home.logoUrl, share.away.logoUrl],
  );
}
