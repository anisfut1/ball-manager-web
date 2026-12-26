// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import type { ActionCenterDto } from "@/lib/api/teamLife";
import { PollResultCards } from "./PollResultCards";

afterEach(cleanup);
const result = (id: string, over: Partial<ActionCenterDto["pollResults"][number]["poll"]> = {}): ActionCenterDto["pollResults"][number] => ({ poll: { id, scope: "club", title: "Stage", question: "Quelle semaine ?", details: null, answerType: "single", options: [], closesAt: "2027-01-15T19:00:00.000Z", teamName: null, ...over }, endedAt: "2027-01-15T19:00:00.000Z", answered: 58 });

it("une carte par sondage ouvert aux répondants, avec le lien vers ses résultats ; rien sinon", () => {
  const { container, rerender } = render(<PollResultCards results={[]} clubSlug="demo" timezone="Europe/Paris" />);
  expect(container.innerHTML).toBe("");
  rerender(<PollResultCards results={[result("p1"), result("p2", { scope: "team", teamName: "U15 (F)", title: "Minibus" })]} clubSlug="demo" timezone="Europe/Paris" />);
  expect(screen.getByRole("heading", { name: "Résultats de sondages" })).toBeTruthy();
  expect(screen.getAllByText(/Terminé vendredi 15 janv\. · 58 réponses/)).toHaveLength(2);
  expect(screen.getByText("Sondage du club")).toBeTruthy();
  expect(screen.getByText("U15 (F)")).toBeTruthy();
  expect(screen.getByRole("link", { name: "Voir les résultats : Stage" }).getAttribute("href")).toBe("/public/demo/sondages/p1");
});
