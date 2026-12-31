// @vitest-environment jsdom
import { act } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { redirect } from "next/navigation";
import { afterEach, expect, it, vi } from "vitest";
import type { MatchDetailsDto } from "@/lib/api/matches";
import { EmarqueSection, loadSheets } from "./EmarqueSection";

vi.mock("next/navigation", async (original) => ({ ...(await original<typeof import("next/navigation")>()), useRouter: () => ({ refresh: vi.fn() }) }));
afterEach(cleanup);

const match = (status: string, sheet: string) => ({ id: "m1", status, isHome: true, teamName: "U15", opponentName: "Agde", emarque: { status: sheet, source: null, lastRetrievedAt: null, qualityWarningCount: null, sheetScore: null } }) as unknown as MatchDetailsDto;
const show = async (m: MatchDetailsDto, load = vi.fn(async () => ({ documents: [], previousSheets: [] }))) => {
  await act(async () => void render(<EmarqueSection match={m} mode="public" isAdmin={false} clubId="c" load={load} />));
  return load;
};

it("match à venir : une ligne, aucune requête", async () => {
  const load = await show(match("scheduled", "pending"));
  expect(screen.getByText("Feuille e-Marque pas encore disponible")).toBeTruthy();
  expect(load).not.toHaveBeenCalled();
});

it.each(["cancelled", "forfeit", "postponed"])("match %s : aucune feuille promise", async (status) => {
  await show(match(status, "not_applicable"));
  expect(screen.queryByText(/une fois le match terminé$/)).toBeNull();
});

it("panne des documents : `null`, dite dans ce bloc ; une redirection vers la connexion passe", async () => {
  await expect(loadSheets(() => Promise.reject(new Error("panne")))).resolves.toBeNull();
  await expect(loadSheets(async () => redirect("/login"))).rejects.toThrow("NEXT_REDIRECT");
});
