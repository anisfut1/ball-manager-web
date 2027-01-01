// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SyncRunDto } from "@/lib/api/integrations";
import type { Connection } from "./connections";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/lib/api/browserClient", () => ({ browserApi: {} }));
import { ConnectionsBoard } from "./ConnectionsBoard";

const NOW = "2027-01-05T12:00:00.000Z";
const ok = { label: "En marche", tone: "success" } as const;
const ROWS: Connection[] = (["ffbb", "fbi", "computer", "sheets", "reminders"] as const).map((key) => ({ key, title: key, badge: ok, detail: "détail", action: null }));
const run = (id: number, over: Partial<SyncRunDto> = {}) => ({ id: String(id), provider: "ffbb", status: "success", startedAt: "2027-01-05T08:04:00Z", finishedAt: "2027-01-05T08:04:38Z", errorLog: null, ...over }) as SyncRunDto;
const show = (over: Partial<Parameters<typeof ConnectionsBoard>[0]> = {}) => render(<ConnectionsBoard clubId="c" clubSlug="demo" rows={ROWS} ffbb={{ enabled: true, lastSyncAt: "2027-01-05T08:04:00Z", lastSyncStatus: "partial" }} runs={[1, 2, 3, 4].map((n) => run(n))} now={NOW} timeZone="Europe/Paris" {...over} />);
afterEach(cleanup);

describe("Connexions", () => {
  it("chaque service ouvre sa page ou son panneau", () => {
    show();
    const services = within(screen.getByRole("list", { name: "Services" }));
    expect(services.getAllByRole("link").map((l) => l.getAttribute("href"))).toEqual(["/c/demo/admin/integrations/fbi", "/c/demo/admin/feuilles?vue=toutes", "/c/demo/admin/settings?ouvrir=pause"]);
    fireEvent.click(services.getByRole("button", { name: /^ffbb/ }));
    const sheet = within(screen.getByRole("dialog", { name: "FFBB" }));
    expect(sheet.getByText("Aujourd'hui à 09:04")).toBeTruthy();
    expect(sheet.getByText("Partielle")).toBeTruthy();
    expect(sheet.getByRole("button", { name: "Mettre à jour maintenant" })).toBeTruthy();
  });

  it("ordinateur à vérifier : le bloc d'aide, seulement alors", () => {
    show();
    expect(screen.queryByText(/est éteint/)).toBeNull();
    cleanup();
    show({ rows: ROWS.map((r) => (r.key === "computer" ? { ...r, badge: { label: "À vérifier", tone: "warning" }, action: "Vérifiez" } : r)) });
    expect(screen.getByText(/L'ordinateur du club est éteint/)).toBeTruthy();
  });

  it("trois mises à jour, puis toutes ; le texte technique dans le détail", () => {
    show({ runs: [run(1, { status: "error", errorLog: "HTTP 503" }), run(2), run(3), run(4)] });
    const list = () => within(screen.getByRole("region", { name: "Dernières mises à jour" }));
    expect(list().getAllByRole("listitem")).toHaveLength(3);
    expect(list().getByText("HTTP 503").closest("details")!.open).toBe(false);
    fireEvent.click(list().getByRole("button", { name: "Toutes" }));
    expect(list().getAllByRole("listitem")).toHaveLength(4);
  });

  it("lecture en panne : dite dans son bloc", () => {
    show({ runs: null, rows: ROWS.map((r) => ({ ...r, badge: null })) });
    expect(screen.getByText("Une partie de l'état est indisponible")).toBeTruthy();
    expect(screen.getByText("Dernières mises à jour indisponibles")).toBeTruthy();
  });
});
