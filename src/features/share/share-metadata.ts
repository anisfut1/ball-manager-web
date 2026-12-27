import type { Metadata } from "next";
import { PLATFORM_NAME } from "@/config/site";

/** Taille conseillée par WhatsApp et Facebook. */
export const SHARE_IMAGE_SIZE = { width: 1200, height: 630 };

/**
 * Aperçu d'un lien partagé. `title` complet, nom du club compris : hors du
 * site, plus rien d'autre ne dit de quel club il s'agit.
 */
export function shareMetadata({ title, description, url, image }: { title: string; description: string; url: string; image: string }): Pick<Metadata, "description" | "openGraph" | "twitter"> {
  const images = [{ url: image, ...SHARE_IMAGE_SIZE, alt: title }];
  return {
    description,
    openGraph: { type: "website", locale: "fr_FR", siteName: PLATFORM_NAME, title, description, url, images },
    twitter: { card: "summary_large_image", title, description, images },
  };
}
