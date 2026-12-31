// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ConvocationPreviewDto, MatchTeamLifeDto } from "@/lib/api/teamLife";
import { beforeLabel, ConvocationEditor } from "./ConvocationEditor";
import { convocation, matchData, sentConvocation } from "./match-prep.fixture";
import type { TeamLifeClient } from "./team-life-client";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const PREVIEW: ConvocationPreviewDto = { recipientsCount: 2, samples: [{ audience: "GUARDIAN", firstName: "Lina", text: "Lina est convoquée samedi 9 janvier." }], unavailableSelected: [], blockers: [] };

beforeEach(() => {
  push.mockReset();
  window.history.replaceState(null, "", "/public/demo/matchs/m1/convocation");
});
afterEach(cleanup);

function show(data: MatchTeamLifeDto = matchData({ convocation: convocation() }), over: Partial<TeamLifeClient> = {}) {
  const client = { saveDraft: vi.fn().mockResolvedValue({ ...data, convocation: data.convocation ?? convocation() }), preview: vi.fn().mockResolvedValue(PREVIEW), send: vi.fn().mockResolvedValue(data), ...over } as unknown as TeamLifeClient & Record<string, ReturnType<typeof vi.fn>>;
  const view = render(<ConvocationEditor client={client} data={data} timezone="Europe/Paris" matchHref="/public/demo/matchs/m1" />);
  return { client, ...view };
}
const title = (name: string) => within(screen.getByRole("heading", { level: 1 })).getByText(name);
const sendButton = () => screen.findByRole("button", { name: "Envoyer la convocation" }) as Promise<HTMLButtonElement>;

describe("Convocation", () => {
  it("première fois : les disponibles choisis par l'API, une heure avant, au gymnase du match", async () => {
    const { client } = show(matchData());
    await waitFor(() => expect(screen.getByRole<HTMLInputElement>("checkbox", { name: /Lina Exemple/ }).checked).toBe(true));
    expect(client.saveDraft).toHaveBeenCalledWith("m1", {});
    expect(screen.getByRole<HTMLInputElement>("checkbox", { name: /Emma Exemple.*Indisponible/ }).checked).toBe(false);
    expect(screen.getByText("2 joueurs choisis", { selector: "p" })).toBeTruthy();
    expect(screen.getByRole("radio", { checked: true }).textContent).toBe("14:00");
    expect(screen.getByText("1 h avant le match")).toBeTruthy();
    expect((screen.getByLabelText(/Lieu de rendez-vous/) as HTMLInputElement).value).toBe("Gymnase municipal");
  });

  it("tout s'enregistre au fil de l'eau, en un seul envoi, puis l'aperçu se relit ; un brouillon intact n'est pas réenregistré", async () => {
    const { client } = show();
    await sendButton();
    expect(client.saveDraft).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("checkbox", { name: /Tom Exemple/ }));
    fireEvent.click(screen.getByRole("radio", { name: "13:45" }));
    fireEvent.change(screen.getByRole("textbox", { name: /Message du coach/ }), { target: { value: "Maillot blanc" } });
    // L'aperçu n'est plus à jour : on ne peut pas envoyer autre chose que ce qui est montré.
    expect((screen.getByRole("button", { name: "Aperçu en cours…" }) as HTMLButtonElement).disabled).toBe(true);
    await waitFor(() => expect(client.saveDraft).toHaveBeenCalledTimes(1));
    expect(client.saveDraft).toHaveBeenCalledWith("m1", { licencieIds: ["lina", "noa", "tom"], meetingAt: "2027-01-09T12:45:00.000Z", meetingPoint: null, coachMessage: "Maillot blanc" });
    await sendButton();
  });

  it("page quittée aussitôt : le brouillon part quand même (heure, lieu et message compris)", async () => {
    const { client, unmount } = show();
    await sendButton();
    fireEvent.change(screen.getByLabelText(/Lieu de rendez-vous/), { target: { value: "Devant la mairie" } });
    unmount();
    await waitFor(() => expect(client.saveDraft).toHaveBeenCalledWith("m1", expect.objectContaining({ meetingPoint: "Devant la mairie" })));
  });

  it("brouillon rouvert : joueurs, heure, lieu et message reviennent", () => {
    show(matchData({ convocation: convocation({ draft: { licencieIds: ["emma"], meetingAt: "2027-01-09T12:10:00.000Z", meetingPoint: "Parking", meetingVenueId: null, coachMessage: "À tout à l'heure" } }) }));
    expect(screen.getByRole<HTMLInputElement>("checkbox", { name: /Emma/ }).checked).toBe(true);
    expect((screen.getByLabelText("Autre heure") as HTMLInputElement).value).toBe("13:10");
    expect((screen.getByLabelText(/Lieu de rendez-vous/) as HTMLInputElement).value).toBe("Parking");
    expect((screen.getByRole("textbox", { name: /Message du coach/ }) as HTMLTextAreaElement).value).toBe("À tout à l'heure");
    expect(screen.getByText("Emma a indiqué être indisponible.")).toBeTruthy();
  });

  it("envoyer : une fois, puis la fiche du match le dit", async () => {
    const { client } = show();
    const button = await sendButton();
    fireEvent.click(button);
    fireEvent.click(button);
    await waitFor(() => expect(push).toHaveBeenCalledWith("/public/demo/matchs/m1?envoi=convocation#vie-equipe"));
    expect(client.send).toHaveBeenCalledTimes(1);
  });

  it("déjà envoyée : « Envoyer la mise à jour » ; le match a changé : à vérifier", async () => {
    show(matchData({ convocation: sentConvocation({ matchChanges: ["DATE"] }) }));
    fireEvent.click(await screen.findByRole("button", { name: "Envoyer la mise à jour" }));
    expect(screen.getByText("Le match a changé de date")).toBeTruthy();
    await waitFor(() => expect(push).toHaveBeenCalledWith("/public/demo/matchs/m1?envoi=maj#vie-equipe"));
  });

  it("date du match reportée : le rendez-vous passe au nouveau jour, à la même heure", async () => {
    const { client } = show(matchData({ convocation: sentConvocation({ matchChanges: ["DATE"] }) }, { startsAt: "2027-01-16T14:00:00.000Z" }));
    await waitFor(() => expect(client.saveDraft).toHaveBeenCalledWith("m1", expect.objectContaining({ meetingAt: "2027-01-16T13:00:00.000Z" })));
  });

  it("textes de l'API, parent et joueur majeur ; ce qui bloque est écrit et l'envoi reste fermé", async () => {
    show(undefined, { preview: vi.fn().mockResolvedValue({ ...PREVIEW, samples: [...PREVIEW.samples, { audience: "ADULT", firstName: "Noa", text: "Tu es convoqué·e." }], blockers: ["Indique le lieu de rendez-vous."], unavailableSelected: ["Emma"] }) });
    expect(await screen.findByText("Indique le lieu de rendez-vous.")).toBeTruthy();
    expect(screen.getByText("Pour un parent")).toBeTruthy();
    expect(screen.getByText("Pour un joueur majeur")).toBeTruthy();
    expect(screen.getByText("Emma a indiqué être indisponible.")).toBeTruthy();
    expect((await sendButton()).disabled).toBe(true);
  });

  it("pannes : aperçu puis envoi, dits sur place, on peut réessayer", async () => {
    const { client } = show(undefined, { preview: vi.fn().mockRejectedValueOnce(new Error("Aperçu en panne.")).mockResolvedValue(PREVIEW), send: vi.fn().mockRejectedValue(new Error("Envoi en panne.")) });
    expect(await screen.findByText("Aperçu en panne.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Envoyer/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Réessayer" }));
    fireEvent.click(await sendButton());
    expect(await screen.findByText("Envoi en panne.")).toBeTruthy();
    expect(push).not.toHaveBeenCalled();
    expect(client.send).toHaveBeenCalledTimes(1);
    expect((await sendButton()).disabled).toBe(false);
  });
});

describe("Ce qui part est ce qui est à l'écran", () => {
  const box = (name: RegExp) => screen.getByRole<HTMLInputElement>("checkbox", { name });

  it("décocher puis recocher pendant l'enregistrement : le brouillon se réécrit avant l'envoi", async () => {
    let done = () => {};
    const { client } = show(undefined, { saveDraft: vi.fn().mockReturnValueOnce(new Promise<void>((resolve) => (done = resolve))).mockResolvedValue(undefined) });
    await sendButton();
    fireEvent.click(box(/Lina/));
    await waitFor(() => expect(client.saveDraft).toHaveBeenCalledTimes(1));
    fireEvent.click(box(/Lina/));
    expect(screen.queryByRole("button", { name: "Envoyer la convocation" })).toBeNull();
    done();
    fireEvent.click(await sendButton());
    await waitFor(() => expect(client.send).toHaveBeenCalledTimes(1));
    expect(client.saveDraft).toHaveBeenLastCalledWith("m1", expect.objectContaining({ licencieIds: ["lina", "noa"] }));
  });

  it("autre onglet, autre coach : on réécrit toujours l'écran juste avant d'envoyer ; les champs sont fermés pendant l'envoi", async () => {
    const order: string[] = [];
    let done = () => {};
    const { client } = show(undefined, { saveDraft: vi.fn(async () => void order.push("brouillon")) as never, send: vi.fn(() => (order.push("envoi"), new Promise((resolve) => (done = () => resolve(matchData()))))) as never });
    fireEvent.click(await sendButton());
    await waitFor(() => expect(client.send).toHaveBeenCalled());
    expect(order).toEqual(["brouillon", "envoi"]);
    expect(screen.getByRole("group").matches(":disabled")).toBe(true);
    done();
    await waitFor(() => expect(push).toHaveBeenCalled());
  });

  it("convoqué sorti de l'équipe : montré, gardé tant qu'on ne le décoche pas", async () => {
    const gone = { licencie: { id: "zoe", firstName: "Zoé", lastName: "Exemple", photoUrl: null }, response: "CONFIRMED" as const, respondedAt: null };
    const conv = sentConvocation({ draft: { ...convocation().draft, licencieIds: ["lina", "zoe"] } });
    const { client } = show(matchData({ convocation: { ...conv, recipients: [...conv.recipients, gone] } }));
    expect(box(/Zoé Exemple.*Plus dans l'équipe/).checked).toBe(true);
    fireEvent.change(screen.getByRole("textbox", { name: /Message du coach/ }), { target: { value: "Merci" } });
    await waitFor(() => expect(client.saveDraft).toHaveBeenCalledWith("m1", expect.objectContaining({ licencieIds: ["lina", "zoe"] })));
  });

  it("salle changée : le rendez-vous à l'ancienne salle suit la nouvelle, et c'est dit ; un autre lieu ne bouge pas", async () => {
    const sent = { meetingAt: null, meetingPoint: "Halle des Sports", coachMessage: null, matchSnapshot: { startsAt: "2027-01-09T14:00:00.000Z", isHome: true, opponent: null, venueName: "Halle des Sports", venueAddress: null, teamName: "U13 F" } };
    const { client } = show(matchData({ convocation: sentConvocation({ matchChanges: ["VENUE"], sent, draft: { ...convocation().draft, meetingPoint: "Halle des Sports" } }) }));
    expect((screen.getByLabelText(/Lieu de rendez-vous/) as HTMLInputElement).value).toBe("Gymnase municipal");
    expect(screen.getByText(/Le rendez-vous suit la nouvelle salle : Gymnase municipal/)).toBeTruthy();
    await waitFor(() => expect(client.saveDraft).toHaveBeenCalledWith("m1", expect.objectContaining({ meetingPoint: null })));
    cleanup();
    show(matchData({ convocation: sentConvocation({ matchChanges: ["VENUE"], sent, draft: { ...convocation().draft, meetingPoint: "Parking" } }) }));
    expect((screen.getByLabelText(/Lieu de rendez-vous/) as HTMLInputElement).value).toBe("Parking");
  });

  it("date du match inconnue : l'heure choisie n'est jamais effacée ; rendez-vous après le début : envoi fermé", async () => {
    const { client } = show(matchData({ convocation: convocation() }, { startsAt: null }));
    fireEvent.click(box(/Tom/));
    await waitFor(() => expect(client.saveDraft).toHaveBeenCalled());
    expect(vi.mocked(client.saveDraft).mock.calls[0]![1]).not.toHaveProperty("meetingAt");
    cleanup();
    show(matchData({ convocation: convocation() }, { startsAt: "2027-01-09T10:00:00.000Z" }));
    expect(await screen.findByText(/Le rendez-vous est après le début du match \(11:00\)/)).toBeTruthy();
    expect((await sendButton()).disabled).toBe(true);
  });

  it("« Le match » : le brouillon s'enregistre avant de partir ; un échec est signalé sur la fiche", async () => {
    const { client } = show();
    await sendButton();
    fireEvent.click(box(/Tom/));
    fireEvent.click(screen.getByRole("link", { name: "Le match" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/public/demo/matchs/m1#vie-equipe"));
    expect(client.saveDraft).toHaveBeenCalledWith("m1", expect.objectContaining({ licencieIds: ["lina", "noa", "tom"] }));
    cleanup();
    push.mockReset();
    show(undefined, { saveDraft: vi.fn().mockRejectedValue(new Error("réseau")) });
    await sendButton();
    fireEvent.click(box(/Tom/));
    fireEvent.click(screen.getByRole("link", { name: "Le match" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/public/demo/matchs/m1?envoi=perdu#vie-equipe"));
  });

  it("seniors : « joueurs »", async () => {
    show(matchData({ convocation: convocation() }, { team: { id: "s", name: "SM1" } }));
    await sendButton();
    expect(screen.getByText(/^2 joueurs la recevront sur leur accueil/)).toBeTruthy();
    expect(screen.getByText("Ce que les joueurs recevront")).toBeTruthy();
  });
});

describe("Trois étapes sur téléphone", () => {
  it("avancer change l'adresse, le retour du navigateur recule d'une étape", async () => {
    show();
    await sendButton();
    fireEvent.click(screen.getByRole("button", { name: "Continuer" }));
    expect(title("Le rendez-vous")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Voir l'aperçu" }));
    expect(title("Tout est bon ?")).toBeTruthy();
    expect(window.location.search).toBe("?etape=3");
    act(() => window.history.back());
    await waitFor(() => expect(title("Le rendez-vous")).toBeTruthy());
    fireEvent.click(screen.getByRole("button", { name: "Qui joue ?" }));
    await waitFor(() => expect(title("Qui joue ?")).toBeTruthy());
    expect(window.location.search).toBe("");
  });

  it("« Modifier » depuis l'aperçu, puis retour : l'étape annoncée, pas la précédente visitée", async () => {
    show();
    await sendButton();
    fireEvent.click(screen.getByRole("button", { name: "Continuer" }));
    fireEvent.click(screen.getByRole("button", { name: "Voir l'aperçu" }));
    fireEvent.click(screen.getByRole("button", { name: "Modifier : Rendez-vous à 14:00" }));
    expect(title("Le rendez-vous")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Qui joue ?" }));
    await waitFor(() => expect(title("Qui joue ?")).toBeTruthy());
  });

  it("aucun joueur : on ne peut pas continuer ; à l'extérieur sans lieu : dit sous le champ", async () => {
    show(matchData({ convocation: convocation({ draft: { licencieIds: ["lina"], meetingAt: null, meetingPoint: null, meetingVenueId: null, coachMessage: null } }) }, { isHome: false }));
    fireEvent.click(screen.getByRole("button", { name: "Voir l'aperçu" }));
    expect(screen.getByText("Match à l'extérieur : indique le lieu de rendez-vous")).toBeTruthy();
    expect(title("Qui joue ?")).toBeTruthy();
    fireEvent.click(screen.getByRole("checkbox", { name: /Lina/ }));
    expect((screen.getByRole("button", { name: "Continuer" }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText("Choisis au moins un joueur")).toBeTruthy();
  });
});

it("combien de temps avant le match", () => {
  expect(["13:45", "14:00", "14:15", "15:00", "15:30"].map((t) => beforeLabel(t, "15:00"))).toEqual(["1 h 15 avant le match", "1 h avant le match", "45 min avant le match", "À l'heure du match", "Après le début du match : à vérifier"]);
});
