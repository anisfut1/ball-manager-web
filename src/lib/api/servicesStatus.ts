import type { ApiFetcher } from "./client";
import type { components } from "./generated/schema";

/** État des services automatiques du club (docs/RAILWAY.md du back). */
export type ServicesStatusDto = components["schemas"]["ServicesStatusDto"];
export type ServiceState = components["schemas"]["ServiceState"];

export function getServicesStatus(fetcher: ApiFetcher, clubId: string): Promise<ServicesStatusDto> {
  return fetcher<ServicesStatusDto>(`/v1/clubs/${clubId}/services-status`);
}
