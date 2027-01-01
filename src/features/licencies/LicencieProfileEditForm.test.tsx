// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LicencieProfileEditForm } from "./LicencieProfileEditForm";
import type { LicencieDto } from "@/lib/api/licencies";
import type { TeamDto } from "@/lib/api/clubs";

const { updateProfile } = vi.hoisted(() => ({ updateProfile: vi.fn() }));

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/lib/api/browserClient", () => ({ browserApi: { licencies: { updateProfile } } }));

const licencie = {
  id: "lic-1",
  firstName: "Lina",
  lastName: "Martin",
  licenseNumber: null,
  birthDate: null,
  active: true,
  teamId: null,
  photoUrl: "https://abcd1234.supabase.co/storage/v1/object/sign/licencie-photos/a.webp?token=t",
  email: "lina@exemple.test",
  phone: null,
} as unknown as LicencieDto;

beforeEach(() => updateProfile.mockReset().mockResolvedValue({}));
afterEach(cleanup);

describe("LicencieProfileEditForm — corps du PATCH", () => {
  it.each(["admin", "self"] as const)("mode %s : ne contient pas photoUrl", async (mode) => {
    render(<LicencieProfileEditForm clubId="club-1" licencie={licencie} mode={mode} teams={[]} />);
    fireEvent.change(screen.getByLabelText(/Téléphone/), { target: { value: "0600000000" } });
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));

    await waitFor(() => expect(updateProfile).toHaveBeenCalledTimes(1));
    const body = updateProfile.mock.calls[0]![2];
    expect(body).not.toHaveProperty("photoUrl");
    expect(body).toMatchObject({ email: "lina@exemple.test", phone: "0600000000" });
  });
});

describe("LicencieProfileEditForm — équipe changée dans « Équipes et rôles », page ouverte", () => {
  const teams = [
    { id: "team-a", name: "U13 F" },
    { id: "team-b", name: "U15 F" },
  ] as unknown as TeamDto[];
  const form = (teamId: string) => <LicencieProfileEditForm clubId="club-1" licencie={{ ...licencie, teamId }} mode="admin" teams={teams} />;
  const team = () => screen.getByLabelText<HTMLSelectElement>(/Équipe principale/);
  const save = () => fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));

  it("montre la nouvelle équipe et ne renvoie pas l'ancienne", async () => {
    const { rerender } = render(form("team-a"));
    rerender(form("team-b"));
    expect(team().value).toBe("team-b");
    fireEvent.change(screen.getByLabelText(/Téléphone/), { target: { value: "0600000000" } });
    save();
    await waitFor(() => expect(updateProfile).toHaveBeenCalledTimes(1));
    expect(updateProfile.mock.calls[0]![2]).not.toHaveProperty("teamId");
  });

  it("équipe choisie ici : envoyée, même « Sans équipe »", async () => {
    render(form("team-a"));
    fireEvent.change(team(), { target: { value: "" } });
    save();
    await waitFor(() => expect(updateProfile).toHaveBeenCalledTimes(1));
    expect(updateProfile.mock.calls[0]![2]).toMatchObject({ teamId: null });
  });
});
