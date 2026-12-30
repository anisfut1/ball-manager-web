import { headers } from "next/headers";
import Image from "next/image";
import { STORE_URL } from "@/config/ios-app";
import { visitorOs } from "@/lib/pwa/platform";
import { cn } from "@/components/ui/cn";

/**
 * Logos officiels en français (`public/badges/`), à ne jamais redessiner ni recolorer : règles d'Apple et de Google.
 * Seule la marge transparente de l'image de Google est retirée, pour la même hauteur.
 */
const BADGES = [
  { os: "ios", href: STORE_URL.ios, src: "/badges/app-store-fr.svg", alt: "Télécharger dans l'App Store", width: 139, height: 44 },
  { os: "android", href: STORE_URL.android, src: "/badges/google-play-fr.png", alt: "Disponible sur Google Play", width: 150, height: 44 },
] as const;

/** Lien vers l'app : celui du téléphone, les deux sur ordinateur. Choisi par le serveur, donc affiché d'emblée. */
export async function StoreBadges({ className }: { className?: string }) {
  const os = visitorOs((await headers()).get("user-agent") ?? "");
  return (
    <div className={cn("flex flex-wrap items-center gap-3", className)}>
      {BADGES.filter((badge) => os === "other" || badge.os === os).map(({ href, src, alt, width, height }) => (
        <a key={href} href={href} className="rounded-[7px]">
          <Image src={src} alt={alt} width={width} height={height} unoptimized className="h-11 w-auto" />
        </a>
      ))}
    </div>
  );
}
