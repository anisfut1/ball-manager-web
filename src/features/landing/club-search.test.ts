import { expect, it } from "vitest";
import { byName, searchClubs } from "./club-search";

const clubs = ["Étoile du Port", "Basket Club des Halles", "Étoile Sportive du Moulin", "BC Saint-Exemple"].map((name) => ({ name }));
const names = (query: string) => searchClubs(clubs, query).map((club) => club.name);

it("sans accents, majuscules, tirets ni ordre des mots", () => {
  expect(names("etoile")).toEqual(["Étoile du Port", "Étoile Sportive du Moulin"]);
  expect(names("  PORT étoile ")).toEqual(["Étoile du Port"]);
  expect(names("saint exemple")).toEqual(["BC Saint-Exemple"]);
});

it("rien tapé, ou que des signes : aucune recherche ; nom inconnu : aucun club", () => {
  expect(names(" ")).toEqual([]);
  expect(names("--")).toEqual([]);
  expect(names("lyon")).toEqual([]);
});

it("ordre alphabétique français, sans changer la liste reçue", () => {
  expect(byName(clubs).map((club) => club.name)).toEqual(["Basket Club des Halles", "BC Saint-Exemple", "Étoile du Port", "Étoile Sportive du Moulin"]);
  expect(clubs[0]!.name).toBe("Étoile du Port");
});
