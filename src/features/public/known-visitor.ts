import "server-only";
import { cookies } from "next/headers";
import { isValidSlug, SESSION_COOKIE } from "@/lib/public-session/policy";
import { HOME_CLUB_COOKIE, KNOWN_COOKIE } from "./known-cookie";

/** Licencié déjà reconnu sur ce navigateur : session persistante du club, ou marqueur posé par le navigateur. Sert à l'affichage, jamais à un droit. */
export async function isKnownVisitor(): Promise<boolean> {
  const jar = await cookies();
  return jar.has(SESSION_COOKIE) || jar.get(KNOWN_COOKIE)?.value === "1";
}

/** Club du licencié déjà reconnu sur ce navigateur, pour `/`. Un repère, jamais un droit : la page du club revérifie tout. */
export async function knownHomeClub(): Promise<string | null> {
  const slug = (await cookies()).get(HOME_CLUB_COOKIE)?.value;
  return slug && isValidSlug(slug) ? slug : null;
}
