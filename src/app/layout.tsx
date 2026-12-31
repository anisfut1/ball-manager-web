import type { Metadata, Viewport } from "next";
import { connection } from "next/server";
import { PLATFORM_NAME, SITE_URL } from "@/config/site";
import { Archivo, IBM_Plex_Mono } from "next/font/google";
import { PwaRegister } from "@/features/pwa/PwaRegister";
import "./globals.css";

/** Interface et chiffres : une seule famille variable (graisse et largeur). design-system/scsb/MASTER.md, en-tête. */
const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
  axes: ["wdth"],
});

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
  themeColor: "#f3f4f7",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Toute page est rendue à la requête : fabriquée à l'avance, ses scripts n'auraient pas le nonce de la CSP et seraient bloqués.
  await connection();
  return (
    <html lang="fr" className={`${archivo.variable} ${plexMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        {children}
        <PwaRegister />
      </body>
    </html>
  );
}
