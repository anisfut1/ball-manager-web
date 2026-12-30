import type { Metadata } from "next";
import Link from "next/link";
import { StoreBadges } from "@/components/brand/StoreBadges";
import { LegalPage, supportEmail } from "@/features/legal/LegalPage";

export const metadata: Metadata = { title: "Aide · Ball Manager", description: "Se connecter, créer son compte, notifications : les réponses aux questions fréquentes." };

export default function SupportPage() {
  const email = supportEmail();
  return (
    <LegalPage title="Aide" updated="décembre 2026">
      <h2>Où trouver l&apos;application ?</h2>
      <p>Elle est gratuite, sur iPhone et sur Android. Tu t&apos;y connectes avec le même compte que sur le site.</p>
      <StoreBadges />

      <h2>Comment me connecter ?</h2>
      <p>
        Choisis ton club et retrouve ton nom (ou celui de ton enfant). Crée ton compte avec ton adresse email et un mot de passe, puis saisis le code reçu par email. Si le club connaît ton adresse, l&apos;accès est immédiat ; sinon, un responsable valide ta demande.
      </p>

      <h2>Je n&apos;ai pas reçu le code</h2>
      <p>Regarde dans les courriers indésirables, puis « Renvoyer le code ». Après trop de codes faux, il faut attendre une heure : un email te prévient.</p>

      <h2>J&apos;avais un lien personnel</h2>
      <p>Les liens personnels s&apos;arrêtent le 31 janvier 2027. Ouvre ton espace avec ton lien et crée ton compte avant cette date : tes enfants et tes réponses sont repris. Après cette date, retrouve ton nom et crée ton compte.</p>

      <h2>J&apos;ai plusieurs enfants au club</h2>
      <p>Avec ton compte, ajoute chaque enfant depuis l&apos;accueil : « Ajouter un enfant ». Chaque parent peut avoir son propre compte.</p>

      <h2>Les notifications n&apos;arrivent pas</h2>
      <p>Vérifie Mon compte → Notifications dans l&apos;app, puis dans les réglages de ton téléphone : Réglages → Notifications → Ball Manager sur iPhone, Paramètres → Notifications → Ball Manager sur Android. Les notifications d&apos;un club s&apos;arrêtent si tu t&apos;en déconnectes.</p>

      <h2>Me déconnecter, ou arrêter</h2>
      <p>
        Mon compte → « Se déconnecter » efface la session du téléphone et arrête les notifications. Supprimer l&apos;app a le même effet. Pour supprimer ton compte, voir la page{" "}
        <Link className="font-medium text-accent-text underline" href="/suppression-compte">Suppression de compte</Link>.
      </p>

      <h2>Contact</h2>
      <p>
        {email ? (
          <>
            Écris à <a className="font-medium text-accent-text underline" href={`mailto:${email}`}>{email}</a>. Pour une question sur l&apos;équipe ou un match, contacte ton club.
          </>
        ) : (
          <>Pour toute question, contacte ton club.</>
        )}
      </p>
      <p className="type-meta">App Store est une marque d&apos;Apple Inc. Google Play et le logo Google Play sont des marques de Google LLC.</p>
    </LegalPage>
  );
}
