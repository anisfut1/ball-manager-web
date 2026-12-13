// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import { PublicPollApp } from "./PublicPollApp";

afterEach(cleanup);

const identity = vi.fn();
vi.mock("@/features/public/PublicIdentityProvider", () => ({ usePublicIdentity: () => ({ identity: identity() }) }));
vi.mock("@/features/licensed-access/LicensedAccessGate", () => ({ LicensedAccessGate: () => <p>Porte d&apos;accès</p> }));
vi.mock("@/lib/publicToken", () => ({ getDeviceTokens: () => ["tok-b"] }));
// Fonction simple (pas un `vi.fn`) : un `vi.fn` qui renvoie une promesse rejetée fait échouer le test même quand l'appelant la gère.
const calls: unknown[][] = [];
let detailImpl: () => Promise<unknown> = () => Promise.resolve(null);
vi.mock("@/lib/api/polls", () => ({ publicPolls: { detail: (...a: unknown[]) => { calls.push(a); return detailImpl(); }, respond: vi.fn() } }));

beforeEach(() => {
  calls.length = 0;
});

describe("écran de réponse : accès", () => {
  it("sans lien reconnu : la porte d'accès de l'espace licencié, aucun appel au back", () => {
    identity.mockReturnValue(null);
    render(<PublicPollApp clubSlug="sete" pollId="p1" timezone="Europe/Paris" />);
    expect(screen.getByText("Porte d'accès")).toBeTruthy();
    expect(calls).toHaveLength(0);
  });

  it("404 : état vide « Ce sondage n'est pas disponible » avec lien vers l'accueil", async () => {
    identity.mockReturnValue({ token: "tok-a" });
    detailImpl = () => Promise.reject(new ApiError(404, "POLL_NOT_FOUND", "x"));
    render(<PublicPollApp clubSlug="sete" pollId="p1" timezone="Europe/Paris" />);
    expect(await screen.findByText("Ce sondage n'est pas disponible")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Retour à l'accueil" }).getAttribute("href")).toBe("/public/sete/accueil");
    expect(calls[0]).toEqual(["sete", ["tok-a", "tok-b"], "p1"]);
  });
});
