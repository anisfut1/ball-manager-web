import type { ApiFetcher } from "./client";
import type { components } from "./generated/schema";

export type MeDto = components["schemas"]["MeDto"];

/** Clubs où le compte suit une fiche. Vide avec une API d'avant ce champ (retour en arrière, site mis en ligne le premier). */
export function licenseeClubsOf(me: MeDto): MeDto["licenseeClubs"] {
  return (me.licenseeClubs as MeDto["licenseeClubs"] | undefined) ?? [];
}

/** GET /v1/me — identité de session (nom d'affichage pour le shell, jamais une donnée métier). */
export async function getMe(fetcher: ApiFetcher): Promise<MeDto> {
  return fetcher<MeDto>("/v1/me");
}
