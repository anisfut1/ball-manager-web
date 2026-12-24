// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { redirect } from "next/navigation";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const api = { issues: { list: vi.fn() }, derogations: { list: vi.fn() } };
vi.mock("@/lib/api/server", () => ({ api }));

const { SuiviCount, SuiviCountValue } = await import("./SuiviCount");
const { listIssuesToHandle } = await import("./suivi");

const open = { status: "open" };
const corrected = { status: "auto_corrected" };

beforeEach(() => {
  vi.clearAllMocks();
  api.issues.list.mockResolvedValue([open, open, open, corrected]);
  api.derogations.list.mockResolvedValue([{ actionRequired: true }, { actionRequired: false }, { actionRequired: true }]);
});
afterEach(cleanup);

/** Composant serveur asynchrone : on rend son résultat. */
async function text(of: "issues" | "derogations" | "total") {
  const { container } = render(<>{await SuiviCountValue({ clubId: "club-1", of })}</>);
  return container.textContent;
}

describe("compteurs de Suivi", () => {
  it("anomalies : sans celles corrigées automatiquement, comme la page", async () => {
    expect(await text("issues")).toBe("3");
    expect(await listIssuesToHandle("club-1")).toHaveLength(3);
    expect(api.derogations.list).not.toHaveBeenCalled();
  });

  it("dérogations : seulement celles qui attendent une réponse du club", async () => {
    expect(await text("derogations")).toBe("2");
    expect(api.issues.list).not.toHaveBeenCalled();
  });

  it("total : somme des deux, avec un libellé pour les lecteurs d'écran", async () => {
    await text("total");
    expect(screen.getByText("5").textContent).toBe("5 à traiter");
  });

  it("rien à zéro", async () => {
    api.issues.list.mockResolvedValue([corrected]);
    api.derogations.list.mockResolvedValue([]);
    for (const of of ["issues", "derogations", "total"] as const) expect(await text(of)).toBe("");
  });

  it("une erreur de l'API masque son compteur et le total, sans casser l'autre", async () => {
    api.derogations.list.mockRejectedValue(new Error("boom"));
    expect(await text("issues")).toBe("3");
    expect(await text("derogations")).toBe("");
    expect(await text("total")).toBe("");
  });

  it("renouvelle son Suspense à chaque requête, pour ne pas retenir un router.refresh()", () => {
    const key = () => SuiviCount({ clubId: "club-1", of: "total" }).key;
    expect(key()).toBeTruthy();
    expect(key()).not.toBe(key());
  });

  it("laisse passer la redirection vers /login d'une session expirée", async () => {
    api.issues.list.mockImplementation(async () => redirect("/login"));
    await expect(SuiviCountValue({ clubId: "club-1", of: "issues" })).rejects.toThrow("NEXT_REDIRECT");
  });
});
