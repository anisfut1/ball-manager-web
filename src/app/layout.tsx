import { SlowLogo } from "@/components/brand/SlowLogo";
import type { Metadata, Viewport } from "next";
import { connection } from "next/server";
import { PLATFORM_NAME, SITE_URL } from "@/config/site";
import { IBM_Plex_Mono, Inter } from "next/font/google";
import { PwaRegister } from "@/features/pwa/PwaRegister";
import "./globals.css";

/** Une seule famille pour tout le site, chiffres compris (design-system/scsb/MASTER.md). */
const inter = Inter({ variable: "--font-inter", subsets: ["latin"], axes: ["opsz"] });

/** Codes et identifiants (rare). */
const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  // Icônes : conventions de fichiers Next (src/app/favicon.ico, icon.png, apple-icon.png).
  title: PLATFORM_NAME,
  description: "Plateforme de gestion sportive multi-clubs (calendrier, feuilles de match, statistiques)",
  // PWA : le manifeste vient de src/app/manifest.ts (ou de celui du club, voir /public/[clubSlug]/layout.tsx).
  applicationName: PLATFORM_NAME,
  appleWebApp: { capable: true, title: PLATFORM_NAME, statusBarStyle: "default" },
  formatDetection: { telephone: false },
  icons: { apple: "/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#f5f5f7",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Toute page est rendue à la requête : fabriquée à l'avance, ses scripts n'auraient pas le nonce de la CSP et seraient bloqués.
  await connection();
  return (
    <html lang="fr" className={`${inter.variable} ${plexMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        {children}
        <SlowLogo />
        <PwaRegister />
      </body>
    </html>
  );
}
