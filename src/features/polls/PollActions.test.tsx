// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PollActions, type PollActionsClient } from "./PollActions";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh }) }));

beforeEach(() => {
  refresh.mockClear();
  URL.createObjectURL = vi.fn(() => "blob:x");
  URL.revokeObjectURL = vi.fn();
});
afterEach(cleanup);

const client = (): PollActionsClient => ({ close: vi.fn().mockResolvedValue({}), remind: vi.fn(), exportCsv: vi.fn().mockResolvedValue(new Blob(["a"], { type: "text/csv" })) });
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
