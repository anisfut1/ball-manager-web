// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import * as f from "@/features/public-home/home.fixtures";
import { AvailabilityCard, ConvocationCard } from "./MatchActionCards";

afterEach(cleanup);
const MESSAGE = "Il me faut ta réponse ce soir.";
const seen = () => screen.queryByText(MESSAGE) !== null;

describe("message de relance sur les cartes de l'accueil", () => {
  it("disponibilité : lu avant de répondre, plus rien dès la réponse", () => {
    const card = (value: "AVAILABLE" | null) => render(<AvailabilityCard action={f.availabilityAction({ reminderMessage: MESSAGE })} timezone="Europe/Paris" value={value} saving={false} onRespond={() => {}} />);
    card(null);
    expect(seen()).toBe(true);
    expect(screen.getByText("Relance de ton coach")).toBeTruthy();
    cleanup();
    card("AVAILABLE");
    expect(seen()).toBe(false);
  });

  it("convocation : seulement en attente et tant que le match a lieu, sans remplacer le message du coach", () => {
    const card = (value: "PENDING" | "DECLINED", matchClosed = false) => render(<ConvocationCard action={f.convocationAction({ reminderMessage: MESSAGE, matchClosed })} timezone="Europe/Paris" value={value} saving={false} onRespond={() => {}} />);
    card("PENDING");
    expect(seen()).toBe(true);
    expect(screen.getByText(/Maillots rouges/)).toBeTruthy();
    cleanup();
    card("DECLINED");
    expect(seen()).toBe(false);
    cleanup();
    card("PENDING", true);
    expect(seen()).toBe(false);
  });
});
