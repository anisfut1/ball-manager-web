import "server-only";
import { ImageResponse } from "next/og";
import { PLATFORM_NAME } from "@/config/site";
import type { PublicClubDto } from "@/lib/api/publicTables";
import { deriveClubAccent, monogram } from "@/lib/ui/accent";
import { loadShareLogo } from "./share-logo";
import { SHARE_IMAGE_SIZE } from "./share-metadata";
import type { MatchShare, ShareSide } from "./share-text";

/**
 * Images d'un lien partagé, dessinées par `next/og` : que du flexbox et des
 * styles en ligne, pas de Tailwind ni de composants du site.
 */
const INK = "#0B1220";
const MUTED = "#5B6475";
const THEIRS = "#3A4150";

type Club = Pick<PublicClubDto, "name" | "logoUrl" | "accentColor">;

/** Un nom long reste dans son cadre. */
const fit = (text: string, size: number, room: number) => Math.round(Math.min(size, (size * room) / Math.max(text.length, 1)));

function Frame({ accent, children }: { accent: string; children: React.ReactNode }) {
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#F3F4F7", color: INK }}>
      <div style={{ height: 18, background: accent }} />
      <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", paddingLeft: 60, paddingRight: 60 }}>{children}</div>
      <div style={{ display: "flex", justifyContent: "center", paddingBottom: 32, fontSize: 28, color: MUTED }}>{PLATFORM_NAME}</div>
    </div>
  );
}

function Logo({ src, name, size, background, ink }: { src: string | null; name: string; size: number; background: string; ink: string }) {
  const box = { width: size, height: size, borderRadius: size / 4.5, display: "flex", alignItems: "center", justifyContent: "center" };
  return src ? (
    <div style={{ ...box, background: "#FFFFFF", border: "2px solid #E1E4EA" }}>
      {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text -- dessiné par next/og, jamais du HTML */}
      <img src={src} width={size * 0.8} height={size * 0.8} style={{ objectFit: "contain" }} />
    </div>
  ) : (
    <div style={{ ...box, background, color: ink, fontSize: size * 0.42 }}>{monogram(name)}</div>
  );
}

/**
 * Dessine l'image en entier avant de répondre. Un logo abîmé fait échouer tout
 * le dessin : on recommence alors avec les initiales.
 */
async function draw(element: (logos: (string | null)[]) => React.ReactElement, logos: (string | null)[], headers: Record<string, string>): Promise<Response> {
  const png = (used: (string | null)[]) => new ImageResponse(element(used), SHARE_IMAGE_SIZE).arrayBuffer();
  const body = await png(logos).catch((error: unknown) => {
    if (logos.every((logo) => logo === null)) throw error;
    return png(logos.map(() => null));
  });
  return new Response(body, { headers: { ...headers, "Content-Type": "image/png" } });
}

export async function clubImage(club: Club, line: string, headers: Record<string, string>): Promise<Response> {
  const { accent, ink } = deriveClubAccent(club.accentColor);
  return draw(
    ([logo = null]) => (
      <Frame accent={accent}>
        <Logo src={logo} name={club.name} size={190} background={accent} ink={ink} />
        <div style={{ marginTop: 28, fontSize: fit(club.name, 78, 24) }}>{club.name}</div>
        <div style={{ marginTop: 10, fontSize: fit(line, 42, 46), color: MUTED }}>{line}</div>
      </Frame>
    ),
    [await loadShareLogo(club.logoUrl)],
    headers,
  );
}

export async function matchImage(club: Club, share: MatchShare, headers: Record<string, string>): Promise<Response> {
  const { accent, ink } = deriveClubAccent(club.accentColor);
  const side = (team: ShareSide, logo: string | null) => {
    const ours = team.name === club.name;
    return (
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 350 }}>
        <Logo src={logo} name={team.name} size={160} background={ours ? accent : THEIRS} ink={ours ? ink : "#FFFFFF"} />
        <div style={{ display: "flex", justifyContent: "center", textAlign: "center", marginTop: 18, height: 92, fontSize: team.name.length > 34 ? 28 : 36, lineHeight: 1.2, overflow: "hidden" }}>{team.name}</div>
      </div>
    );
  };
  return draw(
    ([home = null, away = null]) => (
      <Frame accent={accent}>
        <div style={{ marginBottom: 24, fontSize: fit(share.context, 38, 52), color: MUTED }}>{share.context}</div>
        <div style={{ display: "flex", alignItems: "center" }}>
          {side(share.home, home)}
          <div style={{ display: "flex", justifyContent: "center", width: 360, marginBottom: 70, fontSize: fit(share.center, 90, 8) }}>{share.center}</div>
          {side(share.away, away)}
        </div>
        <div style={{ marginTop: 14, fontSize: fit(share.footer, 38, 52), color: MUTED }}>{share.footer}</div>
      </Frame>
    ),
    await Promise.all([loadShareLogo(share.home.logoUrl), loadShareLogo(share.away.logoUrl)]),
    headers,
  );
}
