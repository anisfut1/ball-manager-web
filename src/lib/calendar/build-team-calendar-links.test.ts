import { describe, expect, it } from "vitest";
import { buildTeamCalendarLinks } from "./build-team-calendar-links";

const TEAM = "26506c73-6595-448f-8441-489122bf3e44";
const base = { clubSlug: "sc-sete-basket", teamId: TEAM, calendarName: "SC Sète Basket — U15 2 M" };
const PATH = `/v1/public/clubs/sc-sete-basket/teams/${TEAM}/calendar.ics`;

describe("buildTeamCalendarLinks", () => {
  it("httpsUrl : même résultat avec ou sans « / » final sur la base (jamais de « // »)", () => {
    const a = buildTeamCalendarLinks({ ...base, apiBaseUrl: "https://api.example.com" });
    const b = buildTeamCalendarLinks({ ...base, apiBaseUrl: "https://api.example.com/" });
    expect(a.httpsUrl).toBe(`https://api.example.com${PATH}`);
    expect(b.httpsUrl).toBe(`https://api.example.com${PATH}`);
    expect(b.httpsUrl.replace("https://", "")).not.toContain("//");
  });

  it("webcalUrl : httpsUrl avec le schéma webcal://", () => {
    const { httpsUrl, webcalUrl } = buildTeamCalendarLinks({ ...base, apiBaseUrl: "https://api.example.com" });
    expect(webcalUrl).toBe(httpsUrl.replace("https://", "webcal://"));
    expect(webcalUrl).toBe(`webcal://api.example.com${PATH}`);
  });

  it("webcalUrl : une base http://localhost:3001 donne webcal://localhost:3001/…", () => {
    const { httpsUrl, webcalUrl } = buildTeamCalendarLinks({ ...base, apiBaseUrl: "http://localhost:3001" });
    expect(webcalUrl).toBe(`webcal://localhost:3001${PATH}`);
    expect(httpsUrl).toBe(`http://localhost:3001${PATH}`);
  });

  it("googleUrl : cid= suivi de l'URL webcal encodée (chaîne exacte)", () => {
    const { googleUrl } = buildTeamCalendarLinks({ ...base, apiBaseUrl: "https://api.example.com" });
    expect(googleUrl).toBe(
      "https://calendar.google.com/calendar/r?cid=" +
        "webcal%3A%2F%2Fapi.example.com%2Fv1%2Fpublic%2Fclubs%2Fsc-sete-basket%2Fteams%2F26506c73-6595-448f-8441-489122bf3e44%2Fcalendar.ics",
    );
  });

  it("outlookUrl : url= (https encodée) et name= encodé, avec è, — et espaces", () => {
    const { outlookUrl, httpsUrl } = buildTeamCalendarLinks({ ...base, apiBaseUrl: "https://api.example.com", calendarName: "SC Sète Basket — U15 2 M" });
    expect(outlookUrl).toBe(
      `https://outlook.live.com/calendar/0/addfromweb?url=${encodeURIComponent(httpsUrl)}&name=SC%20S%C3%A8te%20Basket%20%E2%80%94%20U15%202%20M`,
    );
    expect(outlookUrl).toContain("url=https%3A%2F%2Fapi.example.com%2F");
  });

  it("clubSlug et teamId sont encodés dans le chemin", () => {
    const { httpsUrl } = buildTeamCalendarLinks({ apiBaseUrl: "https://api.example.com", clubSlug: "a b/é", teamId: "x?y#z", calendarName: "n" });
    expect(httpsUrl).toBe("https://api.example.com/v1/public/clubs/a%20b%2F%C3%A9/teams/x%3Fy%23z/calendar.ics");
  });
});
