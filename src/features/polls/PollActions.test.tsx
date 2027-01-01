// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import { PollActions, type PollActionsClient } from "./PollActions";
import { FormalTone } from "@/lib/ui/tone";
import { DraftActions } from "./DraftActions";

vi.mock("@/lib/api/browserClient", () => ({ browserApi: { polls: { remove: vi.fn() } } }));

const refresh = vi.fn();
const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh }) }));

beforeEach(() => {
  refresh.mockClear();
  push.mockClear();
  URL.createObjectURL = vi.fn(() => "blob:x");
  URL.revokeObjectURL = vi.fn();
});
afterEach(cleanup);

const client = () => ({ close: vi.fn().mockResolvedValue({}), reopen: vi.fn().mockResolvedValue({ open: true }), remove: vi.fn().mockResolvedValue(undefined), exportCsv: vi.fn().mockResolvedValue(new Blob(["a"], { type: "text/csv" })) });
const poll = (canReopen = false) => ({ id: "p1", heading: "Repas", scope: "club" as const, closedAt: null, canReopen });
const view = (over: { canExport?: boolean; open?: boolean; c?: PollActionsClient; answered?: number }) =>
  render(
    <FormalTone>
      <PollActions client={over.c ?? client()} clubSlug="demo" poll={poll()} closesAt="2026-12-20T19:00:00.000Z" open={over.open ?? true} answered={over.answered ?? 12} canExport={over.canExport ?? false} timezone="Europe/Paris" selection={["U11"]} />
    </FormalTone>,
  );

describe("export CSV", () => {
  it("administrateur seulement ; télécharge sondage-<date>.csv avec le filtre courant", async () => {
    view({ canExport: false });
    expect(screen.queryByRole("button", { name: /^Exporter/ })).toBeNull();
    cleanup();
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
    const c = client();
    view({ canExport: true, c });
    fireEvent.click(screen.getByRole("button", { name: /^Exporter les réponses/ }));
    await waitFor(() => expect(c.exportCsv).toHaveBeenCalledWith("p1", ["U11"]));
    await waitFor(() => expect(click).toHaveBeenCalled());
    expect((click.mock.instances[0] as unknown as HTMLAnchorElement).download).toMatch(/^sondage-\d{4}-\d{2}-\d{2}\.csv$/);
    click.mockRestore();
  });
});

describe("clore et supprimer", () => {
  it("clore demande, en nommant le sondage, puis relit ; clos : plus de « Clore »", async () => {
    const c = client();
    view({ c });
    fireEvent.click(screen.getByRole("button", { name: /^Clore le sondage/ }));
    expect(c.close).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole("alertdialog", { name: "Clore « Repas » ?" })).getByRole("button", { name: "Clore le sondage" }));
    await waitFor(() => expect(c.close).toHaveBeenCalledWith("p1"));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    cleanup();
    view({ open: false });
    expect(screen.queryByRole("button", { name: /^Clore/ })).toBeNull();
  });

  it.each([
    [12, "Ses 12 réponses et ses relances seront effacés, pour tout le monde. C'est définitif."],
    [1, "Sa réponse et ses relances seront effacés, pour tout le monde. C'est définitif."],
  ])("supprimer, %i réponse(s) : dit ce qui part, puis revient à la liste", async (answered, text) => {
    const c = client();
    view({ c, answered });
    fireEvent.click(screen.getByRole("button", { name: "Supprimer le sondage" }));
    const dialog = within(screen.getByRole("alertdialog", { name: "Supprimer « Repas » ?" }));
    expect(dialog.getByText(text)).toBeTruthy();
    expect(c.remove).not.toHaveBeenCalled();
    fireEvent.click(dialog.getByRole("button", { name: "Supprimer le sondage" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/c/demo/sondages?deleted=1"));
  });

  it("échec : écrit à côté, on reste sur la page", async () => {
    const c = client();
    c.remove.mockRejectedValue(new Error("boom"));
    view({ c });
    fireEvent.click(screen.getByRole("button", { name: "Supprimer le sondage" }));
    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Supprimer le sondage" }));
    expect(await screen.findByText("Le sondage n'a pas pu être supprimé. Réessayez dans un instant.")).toBeTruthy();
    expect(push).not.toHaveBeenCalled();
  });
});

describe("rouvrir", () => {
  const NOW = new Date("2026-12-15T10:00:00.000Z");
  const FUTURE = "2026-12-24T19:00:00.000Z";
  const PAST = "2026-12-10T19:00:00.000Z";
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(NOW);
  });
  afterEach(() => vi.useRealTimers());

  const reopenView = (over: { c?: PollActionsClient; closesAt?: string; open?: boolean; canReopen?: boolean } = {}) => {
    const c = over.c ?? client();
    render(<PollActions client={c} clubSlug="demo" poll={poll(over.canReopen ?? true)} open={over.open ?? false} closesAt={over.closesAt ?? FUTURE} answered={4} canExport={false} timezone="Europe/Paris" selection={[]} />);
    return c;
  };
  const dialog = () => screen.getByRole("alertdialog", { name: "Rouvrir ce sondage ?" });
  const confirmButton = () => within(dialog()).getByRole("button", { name: "Rouvrir" }) as HTMLButtonElement;
  const openDialog = () => fireEvent.click(screen.getByRole("button", { name: /^Rouvrir le sondage/ }));

  it("visible pour un sondage clos ou échu ; absent s'il est ouvert ; jamais sur un brouillon", () => {
    reopenView();
    expect(screen.getByRole("button", { name: /^Rouvrir le sondage/ })).toBeTruthy();
    cleanup();
    reopenView({ open: true });
    expect(screen.queryByRole("button", { name: /^Rouvrir/ })).toBeNull();
    cleanup();
    reopenView({ canReopen: false });
    expect(screen.queryByRole("button", { name: /^Rouvrir/ })).toBeNull();
  });

  it("sentinelle : aucun « Rouvrir » sur un brouillon", () => {
    render(<DraftActions clubId="c" clubSlug="demo" pollId="p1" heading="Repas" />);
    expect(screen.queryByRole("button", { name: /^Rouvrir/ })).toBeNull();
  });

  it("sentinelle : aucun appel sans confirmation (ouverture et annulation)", () => {
    const c = reopenView();
    openDialog();
    expect(dialog()).toBeTruthy();
    expect(c.reopen).not.toHaveBeenCalled();
    fireEvent.click(within(dialog()).getAllByRole("button", { name: "Annuler" }).at(-1)!);
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(c.reopen).not.toHaveBeenCalled();
  });

  it("date d'origine à venir : « Garder » coché par défaut, l'appel part sans closesAt, puis toast et rechargement", async () => {
    const c = reopenView();
    openDialog();
    expect(within(dialog()).getByText(/Chacun pourra de nouveau répondre\. Les réponses reçues sont gardées\. Ceux qui n'ont pas répondu seront prévenus\./)).toBeTruthy();
    expect((within(dialog()).getByRole("radio", { name: /Garder la date de fin \(.* 24 déc\. à 20:00\)/ }) as HTMLInputElement).checked).toBe(true);
    expect(confirmButton().disabled).toBe(false);
    fireEvent.click(confirmButton());
    await waitFor(() => expect(c.reopen).toHaveBeenCalledWith("p1"));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(screen.getByText("Sondage rouvert")).toBeTruthy();
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("date d'origine passée : seul « Choisir une nouvelle date », bouton désactivé jusqu'à une date future", () => {
    reopenView({ closesAt: PAST });
    openDialog();
    expect(within(dialog()).queryByRole("radio", { name: /Garder/ })).toBeNull();
    expect(confirmButton().disabled).toBe(true);
    fireEvent.change(within(dialog()).getByLabelText(/^Date de fin/), { target: { value: "2026-12-14" } });
    fireEvent.change(within(dialog()).getByLabelText(/^Heure de fin/), { target: { value: "18:00" } });
    expect(confirmButton().disabled).toBe(true);
    fireEvent.change(within(dialog()).getByLabelText(/^Date de fin/), { target: { value: "2026-12-16" } });
    expect(confirmButton().disabled).toBe(false);
  });

  it("un raccourci envoie le bon closesAt (horloge figée)", async () => {
    const c = reopenView({ closesAt: PAST });
    openDialog();
    fireEvent.click(within(dialog()).getByRole("button", { name: "3 jours" }));
    expect(confirmButton().disabled).toBe(false);
    fireEvent.click(confirmButton());
    await waitFor(() => expect(c.reopen).toHaveBeenCalledWith("p1", "2026-12-18T10:00:00.000Z"));
  });

  it("« Choisir une nouvelle date » avec une date d'origine à venir : propose les raccourcis et envoie la date choisie", async () => {
    const c = reopenView();
    openDialog();
    fireEvent.click(within(dialog()).getByRole("radio", { name: "Choisir une nouvelle date" }));
    expect(confirmButton().disabled).toBe(true);
    for (const name of ["24 h", "3 jours", "1 semaine", "2 semaines"]) expect(within(dialog()).getByRole("button", { name })).toBeTruthy();
    fireEvent.click(within(dialog()).getByRole("button", { name: "1 semaine" }));
    fireEvent.click(confirmButton());
    await waitFor(() => expect(c.reopen).toHaveBeenCalledWith("p1", "2026-12-22T10:00:00.000Z"));
  });

  it("TOO_MANY_OPEN_TEAM_POLLS s'affiche dans la boîte de dialogue, qui reste ouverte", async () => {
    const c = client();
    vi.mocked(c.reopen).mockRejectedValue(new ApiError(409, "TOO_MANY_OPEN_TEAM_POLLS", "trop"));
    reopenView({ c });
    openDialog();
    fireEvent.click(confirmButton());
    expect(await within(dialog()).findByText(/maximum de sondages ouverts/)).toBeTruthy();
    expect(refresh).not.toHaveBeenCalled();
    expect(screen.queryByText("Sondage rouvert")).toBeNull();
  });
});
