// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";
import { accountErrorMessage } from "./messages";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/lib/api/browserClient", () => ({ browserApi: { accountLinks: { remove: vi.fn(), removeAccount: vi.fn() } } }));
const { WithAccount } = await import("@/features/access/WithAccount");

afterEach(cleanup);

describe("invitation : message du refus du back", () => {
  it("403 LINK_REQUIRES_CLUB_VALIDATION : message clair", () => {
    expect(accountErrorMessage(new ApiError(403, "LINK_REQUIRES_CLUB_VALIDATION", "message du back"))).toBe("Ce rattachement doit d'abord être validé par le club pour inviter un proche.");
  });
  it("autre erreur 4xx : message du back ; 5xx ou inconnue : message générique", () => {
    expect(accountErrorMessage(new ApiError(403, "NOT_LINKED", "Tu ne suis pas ce licencié."))).toBe("Tu ne suis pas ce licencié.");
    expect(accountErrorMessage(new ApiError(500, "X", "interne"))).toBe("Impossible pour le moment. Réessaie dans un instant.");
    expect(accountErrorMessage(new Error("réseau"))).toBe("Impossible pour le moment. Réessaie dans un instant.");
  });
});

describe("textes des rattachements : plus de « sans validation »", () => {
  it("la vue « Avec un compte » n'affiche pas « sans validation »", () => {
    const { container } = render(<WithAccount clubId="c" clubSlug="demo" entries={[]} links={[{ id: "l", licencieId: "f", firstName: "Lina", lastName: "MARTIN", email: "a@exemple.test", status: "active", source: "request", createdAt: "2026-12-01T10:00:00Z" }]} />);
    expect(container.textContent).not.toMatch(/sans validation/i);
  });
  it.each(["src/features/access/WithAccount.tsx", "src/lib/api/accounts.ts"])("%s : commentaires à jour (ni « sans validation », ni rétablissement par accept)", (file) => {
    const source = readFileSync(file, "utf-8");
    expect(source).not.toMatch(/sans validation/i);
    expect(source).not.toMatch(/rétablissable par/i);
  });
});
