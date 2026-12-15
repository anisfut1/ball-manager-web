// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import { PollActions, type PollActionsClient } from "./PollActions";
import { DraftActions } from "./DraftActions";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh }) }));

beforeEach(() => {
  refresh.mockClear();
  URL.createObjectURL = vi.fn(() => "blob:x");
  URL.revokeObjectURL = vi.fn();
});
afterEach(cleanup);

const client = (): PollActionsClient => ({ close: vi.fn().mockResolvedValue({}), reopen: vi.fn().mockResolvedValue({ open: true }), remind: vi.fn(), exportCsv: vi.fn().mockResolvedValue(new Blob(["a"], { type: "text/csv" })) });
const quota = { used: 0, max: 3, nextAllowedAt: null };
const view = (over: { canExport: boolean; open?: boolean; c?: PollActionsClient }) =>
  render(<PollActions client={over.c ?? client()} pollId="p1" open={over.open ?? true} canExport={over.canExport} timezone="Europe/Paris" noResponse={13} quota={quota} selection={["U11"]} />);

describe("export CSV", () => {
  it("absent pour le correspondant, présent pour club_admin", () => {
    view({ canExport: false });
    expect(screen.queryByRole("button", { name: "Exporter en CSV" })).toBeNull();
    cleanup();
    view({ canExport: true });
    expect(screen.getByRole("button", { name: "Exporter en CSV" })).toBeTruthy();
  });

  it("télécharge le Blob sous sondage-<date>.csv, avec le filtre courant", async () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
    const c = client();
    view({ canExport: true, c });
    fireEvent.click(screen.getByRole("button", { name: "Exporter en CSV" }));
    await waitFor(() => expect(c.exportCsv).toHaveBeenCalledWith("p1", ["U11"]));
    await waitFor(() => expect(click).toHaveBeenCalled());
    const anchor = click.mock.instances[0] as unknown as HTMLAnchorElement;
    expect(anchor.download).toMatch(/^sondage-\d{4}-\d{2}-\d{2}\.csv$/);
    click.mockRestore();
  });
});

describe("clôture et relance", () => {
  it("Clore demande confirmation, puis clôt et rafraîchit", async () => {
    const c = client();
    view({ canExport: false, c });
    fireEvent.click(screen.getByRole("button", { name: "Clore" }));
    expect(c.close).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole("alertdialog", { name: "Clore ce sondage ?" })).getByRole("button", { name: "Clore" }));
    await waitFor(() => expect(c.close).toHaveBeenCalledWith("p1"));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it("« Relancer les N sans réponse » ; clos : ni Clore ni Relancer", () => {
    view({ canExport: false });
    expect(screen.getByRole("button", { name: "Relancer les 13 sans réponse" })).toBeTruthy();
    cleanup();
    view({ canExport: false, open: false });
    expect(screen.queryByRole("button", { name: "Clore" })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Relancer/ })).toBeNull();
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
    render(<PollActions client={c} pollId="p1" open={over.open ?? false} canReopen={over.canReopen ?? true} closesAt={over.closesAt ?? FUTURE} canExport={false} timezone="Europe/Paris" noResponse={4} quota={quota} selection={[]} />);
    return c;
  };
  const dialog = () => screen.getByRole("alertdialog", { name: "Rouvrir ce sondage ?" });
  const confirmButton = () => within(dialog()).getByRole("button", { name: "Rouvrir" }) as HTMLButtonElement;
  const openDialog = () => fireEvent.click(screen.getByRole("button", { name: "Rouvrir" }));

  it("visible pour un sondage clos ou échu ; absent s'il est ouvert ; jamais sur un brouillon", () => {
    reopenView();
    expect(screen.getByRole("button", { name: "Rouvrir" })).toBeTruthy();
    cleanup();
    reopenView({ open: true });
    expect(screen.queryByRole("button", { name: "Rouvrir" })).toBeNull();
    cleanup();
    reopenView({ canReopen: false });
    expect(screen.queryByRole("button", { name: "Rouvrir" })).toBeNull();
  });

  it("sentinelle : aucun « Rouvrir » sur un brouillon", () => {
    render(<DraftActions clubSlug="demo" pollId="p1" remove={vi.fn()} />);
    expect(screen.queryByRole("button", { name: "Rouvrir" })).toBeNull();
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
    expect(within(dialog()).getByText(/Les licenciés pourront de nouveau répondre\. Les réponses reçues sont conservées\. Ceux qui n'ont pas répondu seront prévenus\./)).toBeTruthy();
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
