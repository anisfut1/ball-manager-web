import type { Metadata } from "next";
import { isClubSearchable, PLATFORM_NAME } from "@/config/site";
import { ApiError } from "@/lib/api/errors";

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

/**
 * Page montrée à Google dont les données n'ont pas pu être lues. Club inconnu :
 * rien, le `noindex` du layout s'applique. API en panne : on lève ce `noindex`,
 * sinon quelques minutes de panne suffiraient à faire retirer la page de Google.
 */
export function metadataWithoutData(error: unknown, clubSlug: string): Metadata {
  return error instanceof ApiError && error.status === 404 ? {} : { robots: searchRobots(clubSlug) };
}

/** Lève le `noindex` du layout, sauf pour un club de démonstration. */
export function searchRobots(clubSlug: string): { index: boolean; follow: boolean } {
  const searchable = isClubSearchable(clubSlug);
  return { index: searchable, follow: searchable };
}
