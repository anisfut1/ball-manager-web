// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PollDto } from "@/lib/api/polls";
import { PollForm, type PollFormClient } from "./PollForm";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }) }));
afterEach(cleanup);

const categories = [
  { category: "U11", label: "U11", count: 12 },
  { category: "U13", label: "U13", count: 9 },
];
const groups = [
  { group: "staff" as const, label: "Staff", count: 6 },
  { group: "coaches" as const, label: "Coachs", count: 14 },
];
const teams = [{ id: "t1", name: "U11 A" }, { id: "t2", name: "U13 B" }];
const saved = { id: "p1", status: "draft" } as PollDto;

function makeClient(): PollFormClient {
  return {
    audiencePreview: vi.fn().mockResolvedValue({ targeted: 10, reachable: 9, unreachable: 1 }),
    create: vi.fn().mockResolvedValue(saved),
    update: vi.fn().mockResolvedValue(saved),
    send: vi.fn().mockResolvedValue(saved),
  };
}
function setup(client = makeClient(), initial?: PollDto) {
  render(<PollForm client={client} clubSlug="demo" timezone="Europe/Paris" categories={categories} groups={groups} teams={teams} initial={initial} />);
  return client;
}
const pick = (name: string) => fireEvent.click(screen.getByRole("radio", { name }));
const toggle = () => screen.getByRole("button", { name: /Catégories visées/ });
const chip = (name: RegExp) => screen.getByRole("button", { name });
const type = (label: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const fill = () => {
  type(/^Titre/, "Repas");
  type(/^Intitulé/, "Quel jour ?");
  type("Choix 1", "Vendredi");
  type("Choix 2", "Samedi");
};
const legacy = { id: "p9", scope: "club", title: "Repas", question: "Q ?", details: null, answerType: "text", options: [], audience: { type: "staff", categories: [], teamIds: [], groups: [] }, status: "draft", resultsVisibility: "staff", autoRemind: true, open: false, closesAt: "2026-12-20T19:00:00.000Z", sentAt: null, closedAt: null, createdAt: "2026-12-10T10:00:00.000Z", targeted: null, reachable: null } as unknown as PollDto;

describe("sélecteur du haut", () => {
  it("trois choix, plus de « Staff »", () => {
    setup();
    expect(screen.getAllByRole("radio").map((r) => r.textContent).filter((t) => ["Tous les licenciés", "Par catégorie", "Certaines équipes", "Staff"].includes(t ?? ""))).toEqual(["Tous les licenciés", "Par catégorie", "Certaines équipes"]);
    expect(screen.queryByRole("radio", { name: "Staff" })).toBeNull();
  });
});

describe("« Par catégorie »", () => {
  it("déplié d'office sans sélection, avec effectifs et aide", () => {
    setup();
    pick("Par catégorie");
    expect(toggle().getAttribute("aria-expanded")).toBe("true");
    expect(toggle().textContent).toContain("0 sélectionnée");
    const group = within(screen.getByRole("group", { name: "Encadrement" }));
    expect(group.getByRole("button", { name: /^Staff\s*6$/ })).toBeTruthy();
    expect(group.getByRole("button", { name: /^Coachs\s*14$/ })).toBeTruthy();
    expect(screen.getByText("Staff : admins et coordinateurs. Coachs : licenciés qui coachent au moins une équipe.")).toBeTruthy();
    expect(screen.getByText(/ne reçoit le sondage qu'une fois/)).toBeTruthy();
  });

  it("le résumé suit la sélection (groupes d'abord) ; replié, le contenu disparaît", () => {
    setup();
    pick("Par catégorie");
    fireEvent.click(chip(/^U13/));
    fireEvent.click(chip(/^Coachs/));
    fireEvent.click(chip(/^U11/));
    expect(chip(/^Coachs/).getAttribute("aria-pressed")).toBe("true");
    expect(toggle().textContent).toContain("3 sélectionnées");
    expect(toggle().textContent).toContain("Coachs, U11, U13");
    fireEvent.click(toggle());
    expect(toggle().getAttribute("aria-expanded")).toBe("false");
    expect(toggle().textContent).toContain("Modifier");
    expect(screen.queryByRole("button", { name: /^U11/ })).toBeNull();
  });

  it("replié par défaut quand une sélection existe déjà", () => {
    const poll = { ...legacy, audience: { type: "categories", categories: ["U11"], teamIds: [], groups: [] } } as unknown as PollDto;
    setup(makeClient(), poll);
    expect(toggle().getAttribute("aria-expanded")).toBe("false");
  });

  it("« Tout sélectionner » prend catégories et groupes, « Effacer » vide", () => {
    setup();
    pick("Par catégorie");
    fireEvent.click(screen.getByRole("button", { name: "Tout sélectionner" }));
    expect(toggle().textContent).toContain("4 sélectionnées");
    expect(toggle().textContent).toContain("Staff, Coachs, U11, U13");
    fireEvent.click(screen.getByRole("button", { name: "Effacer" }));
    expect(toggle().textContent).toContain("0 sélectionnée");
  });

  it("Coachs seul : aperçu et enregistrement envoient categories + groups", async () => {
    const client = setup();
    pick("Par catégorie");
    fireEvent.click(chip(/^Coachs/));
    await waitFor(() => expect(client.audiencePreview).toHaveBeenLastCalledWith({ type: "categories", categories: [], groups: ["coaches"] }));
    fill();
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer le brouillon" }));
    await waitFor(() => expect(client.create).toHaveBeenCalled());
    expect(vi.mocked(client.create).mock.calls[0]![0].audience).toEqual({ type: "categories", categories: [], groups: ["coaches"] });
  });

  it("rien de choisi : message d'erreur dédié, aucune requête", () => {
    const client = setup();
    pick("Par catégorie");
    fill();
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer le brouillon" }));
    expect(screen.getByText("Choisis au moins une catégorie ou un groupe.")).toBeTruthy();
    expect(client.create).not.toHaveBeenCalled();
  });
});

describe("« Certaines équipes »", () => {
  it("déplié d'office sans sélection, puis résumé replié avec les noms", () => {
    setup();
    pick("Certaines équipes");
    const head = screen.getByRole("button", { name: /Équipes visées/ });
    expect(head.getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(screen.getByRole("checkbox", { name: "U13 B" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "U11 A" }));
    expect(head.textContent).toContain("2 sélectionnées");
    expect(head.textContent).toContain("U11 A, U13 B");
    fireEvent.click(head);
    expect(head.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("checkbox", { name: "U11 A" })).toBeNull();
  });
});

describe("ancien brouillon « staff »", () => {
  it("converti en Staff + Coachs avec bandeau, et enregistré en categories + groups", async () => {
    const client = setup(makeClient(), legacy);
    expect(screen.getByText("Ce brouillon visait l'ancien groupe Staff : il est converti en Staff + Coachs.")).toBeTruthy();
    expect(toggle().textContent).toContain("Staff, Coachs");
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer le brouillon" }));
    await waitFor(() => expect(client.update).toHaveBeenCalled());
    expect(vi.mocked(client.update).mock.calls[0]![1].audience).toEqual({ type: "categories", categories: [], groups: ["staff", "coaches"] });
  });
});

describe("sentinelles", () => {
  it("aucune requête n'envoie type « staff », ni groups avec all ou teams", async () => {
    const client = setup();
    fill();
    pick("Par catégorie");
    fireEvent.click(chip(/^Staff/));
    pick("Tous les licenciés");
    await waitFor(() => expect(client.audiencePreview).toHaveBeenLastCalledWith({ type: "all" }));
    pick("Certaines équipes");
    fireEvent.click(screen.getByRole("checkbox", { name: "U11 A" }));
    await waitFor(() => expect(client.audiencePreview).toHaveBeenLastCalledWith({ type: "teams", teamIds: ["t1"] }));
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer le brouillon" }));
    await waitFor(() => expect(client.create).toHaveBeenCalled());
    const sent = [...vi.mocked(client.audiencePreview).mock.calls.map((c) => c[0]), ...vi.mocked(client.create).mock.calls.map((c) => c[0].audience)];
    for (const a of sent) {
      expect(a.type).not.toBe("staff");
      if (a.type === "all" || a.type === "teams") expect(a).not.toHaveProperty("groups");
    }
  });
});
