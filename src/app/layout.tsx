import type { Metadata, Viewport } from "next";
import { PLATFORM_NAME } from "@/config/site";
import { IBM_Plex_Mono, IBM_Plex_Sans, IBM_Plex_Sans_Condensed } from "next/font/google";
import { PwaRegister } from "@/features/pwa/PwaRegister";
import "./globals.css";

/** Interface : une seule famille, 400 et 500 (600 pour une emphase rare). design-system/scsb/MASTER.md §4. */
const plexSans = IBM_Plex_Sans({
  variable: "--font-plex-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

/** Chiffres de tableau d'affichage : scores, horaires, rangs (chiffres tabulaires). */
const plexCondensed = IBM_Plex_Sans_Condensed({
  variable: "--font-plex-condensed",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

/** Codes et identifiants (rare). */
const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
});

export const metadata: Metadata = {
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
  themeColor: "#f5f5f3",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${plexSans.variable} ${plexCondensed.variable} ${plexMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        {children}
        <PwaRegister />
      </body>
    </html>
  );
}
