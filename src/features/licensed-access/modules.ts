import { CalendarClock, CalendarRange, ClipboardList, House, Shirt, Smartphone, Timer, type LucideIcon } from "lucide-react";
import type { PublicLinkTarget } from "@/lib/api/publicTables";

/**
 * Espaces réservés aux licenciés : une seule porte d'entrée
 * (`LicensedAccessGate`), chaque module n'apporte que son contexte — titre,
 * phrase métier, icône et page de retour du lien envoyé par email.
 * Aucune logique d'accès ici (le serveur reste seul juge des droits).
 */
export type LicensedAccessModuleId = "home" | "team" | "planning" | "trainings" | "tables" | "derogations" | "booking" | "app";

export interface LicensedAccessModule {
  title: string;
  /** Phrase métier, courte : la recherche doit rester visible sans défiler sur mobile. */
  description: string;
  icon: LucideIcon;
  /** Page ouverte par le lien reçu par email. */
  returnTo: PublicLinkTarget;
  /** Public restreint, affiché en pastille (« Réservé aux coachs »…). */
  audience?: string;
}

export const licensedAccessModules: Record<LicensedAccessModuleId, LicensedAccessModule> = {
  home: {
    title: "Ton espace licencié",
    description: "Tes matchs, tes entraînements et tes tables de marque, pour toi ou tes enfants",
    icon: House,
    returnTo: "accueil",
  },
  team: {
    title: "Mon équipe",
    description: "Le prochain match, les entraînements et l'effectif de ton équipe",
    icon: Shirt,
    returnTo: "accueil",
  },
  planning: {
    title: "Planning",
    description: "Les matchs et entraînements de ton équipe ou de tes enfants, semaine par semaine",
    icon: CalendarRange,
    returnTo: "accueil",
  },
  trainings: {
    title: "Entraînements",
    description: "Planifie les entraînements de ton équipe et vois qui vient",
    icon: Timer,
    returnTo: "accueil",
    audience: "Réservé aux coachs",
  },
  tables: {
    title: "Tables de marque",
    description: "Positionne-toi sur les matchs à domicile et retrouve tes affectations",
    icon: ClipboardList,
    returnTo: "tables",
  },
  booking: {
    title: "Réservation de salle",
    description: "Le planning des matchs du mois, à envoyer pour réserver les gymnases",
    icon: CalendarRange,
    returnTo: "accueil",
    audience: "Coordinateur et administrateurs",
  },
  derogations: {
    title: "Dérogations",
    description: "Suis les demandes de dérogation des matchs de tes équipes",
    icon: CalendarClock,
    returnTo: "derogations",
    audience: "Coachs, coordinateur et administrateurs",
  },
  app: {
    title: "Application Ball Manager",
    description: "Connecte-toi avec ton compte, ou crée-le en une minute",
    icon: Smartphone,
    returnTo: "accueil",
  },
};
