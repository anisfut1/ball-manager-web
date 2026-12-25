import "server-only";
import { cookies } from "next/headers";
import { SESSION_COOKIE } from "@/lib/public-session/policy";
import { KNOWN_COOKIE } from "./known-cookie";

/** Licencié déjà reconnu sur ce navigateur : session persistante du club, ou marqueur posé par le navigateur. Sert à l'affichage, jamais à un droit. */
export async function isKnownVisitor(): Promise<boolean> {
  const jar = await cookies();
  return jar.has(SESSION_COOKIE) || jar.get(KNOWN_COOKIE)?.value === "1";
}
