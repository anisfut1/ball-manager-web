// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LicencieProfileEditForm } from "./LicencieProfileEditForm";
import type { LicencieDto } from "@/lib/api/licencies";

const { updateProfile } = vi.hoisted(() => ({ updateProfile: vi.fn() }));

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/lib/api/browserClient", () => ({ browserApi: { licencies: { updateProfile } } }));

const onDirty = vi.fn();
const onSaved = vi.fn();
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
  it.each(["admin", "self"] as const)("mode %s : ni photoUrl, ni équipe : un vieux formulaire ne remet jamais l'ancienne", async (mode) => {
    render(<LicencieProfileEditForm clubId="club-1" licencie={licencie} mode={mode} onDirty={onDirty} onSaved={onSaved} />);
    fireEvent.change(screen.getByLabelText(/Téléphone/), { target: { value: "0600000000" } });
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));

    await waitFor(() => expect(updateProfile).toHaveBeenCalledTimes(1));
    const body = updateProfile.mock.calls[0]![2];
    expect(body).not.toHaveProperty("photoUrl");
    expect(body).not.toHaveProperty("teamId");
    expect(onDirty).toHaveBeenCalledWith(true);
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(body).toMatchObject({ email: "lina@exemple.test", phone: "0600000000" });
  });
});
