import { describe, expect, it } from "vitest";
import { safeRedirectPath } from "./redirect";

describe("safeRedirectPath", () => {
  it("garde un chemin du site, requête comprise", () => {
    expect(safeRedirectPath("/c/sete/matchs/reservation-salle?mois=2026-12&pdf=1")).toBe("/c/sete/matchs/reservation-salle?mois=2026-12&pdf=1");
  });
  it("garde les accents et caractères encodés", () => {
    for (const path of ["/c/sète/équipes", "/c/sete/matchs?q=a%20b%2Fc", "/public/demo/compte#session"]) expect(safeRedirectPath(path)).toBe(path);
  });
  it("refuse tout ce qui sort du site", () => {
    for (const value of ["https://evil.test", "//evil.test", "/\\evil.test", "evil", "", null, undefined, "/a\nb", "/\t/evil.test", "/\r/evil.test", "/a\\b", "/ /evil.test", "/\u0000/evil.test", "\t//evil.test", "/.//evil.test", "/x/..//evil.test", "/%2e//evil.test"]) expect(safeRedirectPath(value)).toBe("/");
  });
});
