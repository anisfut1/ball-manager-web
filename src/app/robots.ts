import type { MetadataRoute } from "next";
import { SITE_URL } from "@/config/site";

/**
 * Les pages publiques à cacher (fiches de personnes, espace membre) portent un
 * `noindex` et ne sont PAS citées ici : un robot interdit d'entrée ne lirait pas ce `noindex`.
 */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/c/", "/platform/"] }, sitemap: `${SITE_URL}/sitemap.xml` };
}
