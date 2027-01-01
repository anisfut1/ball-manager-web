// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { NavSection } from "@/components/shell/nav";
import type { ClubRole } from "@/lib/permissions/roles";

let roles: ClubRole[] = [];
const club = () => ({ id: "club-1", slug: "demo", name: "Club", logoUrl: null, accentColor: null, roles });
const suiviCount = vi.fn();

vi.mock("@/lib/tenancy/club-context", () => ({ requireClubContext: async () => club(), listUserClubs: async () => [club()] }));
vi.mock("@/components/shell/session", () => ({ licenseeHref: () => undefined, getShellIdentity: async () => ({ user: { displayName: "Demo", email: null }, isPlatformAdmin: false, licenseeSlugs: [] }) }));
vi.mock("@/components/shell/AppShell", () => ({
  AppShell: ({ sections }: { sections: NavSection[] }) => sections.flatMap((s) => s.items).map((item) => <p key={item.href}>{item.badge}</p>),
}));
vi.mock("@/features/admin/SuiviCount", () => ({
  SuiviCount: (props: { clubId: string; of: string }) => {
    suiviCount(props);
    return <i data-testid="badge" />;
  },
}));

const { default: ClubLayout } = await import("./layout");

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const renderLayout = async () => render(await ClubLayout({ children: null, params: Promise.resolve({ clubSlug: "demo" }) }));

describe("layout club — pastille de Suivi", () => {
  it("club_admin : Suivi et Réglages disent chacun ce qui attend", async () => {
    roles = ["club_admin"];
    await renderLayout();
    expect(screen.getAllByTestId("badge")).toHaveLength(2);
    expect(suiviCount).toHaveBeenCalledWith({ clubId: "club-1", of: "total" });
    expect(suiviCount).toHaveBeenCalledWith({ clubId: "club-1", of: "settings" });
  });

  it("autres rôles : le compteur n'est jamais rendu, donc aucun appel à l'API", async () => {
    roles = ["coach", "correspondant_club", "responsable_tables", "joueur", "parent"];
    await renderLayout();
    expect(suiviCount).not.toHaveBeenCalled();
  });
});
