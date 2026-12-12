import { describe, expect, it, vi } from "vitest";
import { categoriesParam, listPollRecipients, listPolls } from "./polls";

describe("polls api", () => {
  it("categoriesParam : « Sans catégorie » devient _none", () => {
    expect(categoriesParam(["U11", null, "U13"])).toBe("U11,_none,U13");
  });

  it("liste : le scope est dans l'URL", async () => {
    const fetcher = vi.fn().mockResolvedValue({ polls: [] });
    await listPolls(fetcher as never, "club-1", "team");
    expect(fetcher).toHaveBeenCalledWith("/v1/clubs/club-1/polls?scope=team");
  });

  it("destinataires : filtres encodés, valeurs vides omises", async () => {
    const fetcher = vi.fn().mockResolvedValue({ recipients: [], total: 0, nextCursor: null });
    await listPollRecipients(fetcher as never, "c", "p", { status: "option:abc", categories: ["U11", null], q: "" });
    expect(fetcher).toHaveBeenCalledWith("/v1/clubs/c/polls/p/recipients?status=option%3Aabc&categories=U11%2C_none");
  });
});
