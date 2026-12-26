import type { Metadata } from "next";
import { LegalPage, supportEmail } from "@/features/legal/LegalPage";

export const metadata: Metadata = { title: "Suppression de compte · Ball Manager", description: "Supprimer ton compte Ball Manager : comment faire, ce qui est supprimé et ce qui est conservé." };

/** Étapes numérotées : `LegalPage` met des puces sur tous les `li`, d'où le `!`. */
const STEPS = "flex flex-col gap-1 [&>li]:list-decimal!";

/**
 * Page publique exigée par Google Play (suppression de compte). Décrit
 * UNIQUEMENT ce que fait le code : ball-manager-back, `DELETE …/account` et
 * `DELETE …/auth/me`.
 */
export default function AccountDeletionPage() {
  const email = supportEmail();
  const mailLink = email ? <a className="font-medium text-accent-text underline" href={`mailto:${email}`}>{email}</a> : null;
  return (
    <LegalPage title="Supprimer mon compte" updated="décembre 2026">
      <p>Cette page concerne l&apos;application Ball Manager (iPhone et Android) et le site ball-manager.fr.</p>

      <h2>1. Sur le site</h2>
      <p>Pour un compte avec e-mail et mot de passe, même s&apos;il ne suit aucun licencié.</p>
      <ol className={STEPS}>
        <li>Ouvre la page « Mon compte » de ton club.</li>
        <li>Connecte-toi.</li>
        <li>En bas, touche « Supprimer mon compte ».</li>
        <li>Touche « Oui, supprimer définitivement ».</li>
      </ol>
      <p className="font-medium">Trouver la page de ton club :</p>
      <ul>
        <li>ouvre l&apos;e-mail contenant ton code Ball Manager, reçu à la création du compte, puis touche « Ouvrir Ball Manager » ;</li>
        <li>
          ou ouvre l&apos;espace de ton club sur le site. Son adresse commence par <span className="break-all font-mono text-[13px]">www.ball-manager.fr/public/</span>, suivi du nom du club. Ajoute <span className="font-mono text-[13px]">/compte</span> juste après ce nom.
        </li>
      </ul>

      <h2>2. Dans l&apos;application</h2>
      <ol className={STEPS}>
        <li>Ouvre Ball Manager et choisis ton club.</li>
        <li>Touche ton avatar, en haut à droite.</li>
        <li>Touche « Profil ».</li>
        <li>En bas, sous « Compte », touche « Supprimer mon compte ».</li>
        <li>Touche « Supprimer définitivement ».</li>
      </ol>

      <h2>Si tu as plusieurs clubs</h2>
      <p>Ton compte est le même dans tous tes clubs. Le supprimer depuis un club le retire de tous.</p>
      <p>Sans compte, avec des liens personnels, l&apos;application supprime ton accès dans chaque club enregistré sur ton téléphone. Un club absent du téléphone n&apos;est pas concerné.</p>
      <p>La suppression est immédiate et définitive.</p>

      <h2>3. Par e-mail, en dernier recours</h2>
      {email ? (
        <>
          <p>Si tu ne peux pas te connecter, si tu es administrateur d&apos;un club, ou si la suppression échoue, écris à {mailLink}.</p>
          <p>Écris depuis l&apos;adresse e-mail de ton compte. Nous pouvons te demander de confirmer ta demande. Indique :</p>
          <ul>
            <li>l&apos;adresse e-mail de ton compte ;</li>
            <li>le nom de ton club ;</li>
            <li>si tu n&apos;as pas de compte, le nom du licencié.</li>
          </ul>
          <p>Nous répondons sous un mois.</p>
        </>
      ) : (
        <p>Si tu ne peux pas te connecter, si tu es administrateur d&apos;un club, ou si la suppression échoue, contacte directement ton club.</p>
      )}

      <h2>Ce qui est supprimé</h2>
      <p className="font-medium">Avec un compte :</p>
      <ul>
        <li>ton compte, avec ton adresse e-mail et ton mot de passe ;</li>
        <li>ses rattachements aux licenciés ;</li>
        <li>ses jetons de notification ;</li>
        <li>ses rôles dans les clubs.</li>
      </ul>
      <p className="font-medium">Avec un lien personnel, sans compte, pour chaque personne enregistrée sur ton appareil :</p>
      <ul>
        <li>ses liens personnels et ses accès sur les appareils ;</li>
        <li>les jetons de notification des sessions fermées ;</li>
        <li>l&apos;e-mail, le téléphone et la photo de sa fiche ;</li>
        <li>ses rôles (coach, administrateur, coordinateur) et ses demandes d&apos;accès.</li>
      </ul>
      <p>Un autre parent qui utilise le même lien perd aussi son accès.</p>

      <h2>Ce qui est conservé</h2>
      <ul>
        <li>nom, prénom, date de naissance, sexe, numéro de licence, catégorie et équipe ;</li>
        <li>les réponses aux convocations et les présences ;</li>
        <li>les demandes et messages de dérogation, avec le nom de leur auteur ;</li>
        <li>les résultats et statistiques de match.</li>
      </ul>
      <p>La fiche licencié est gérée par le club ; pour ces données, nous transmettons ta demande au club.</p>
      <p>
        Si tu supprimes un compte, l&apos;e-mail, le téléphone et la photo de la fiche restent aussi. Les liens personnels déjà envoyés par le club restent valables jusqu&apos;au 31 janvier 2027. Pour faire effacer l&apos;e-mail, le téléphone et la photo, {email ? <>écris à {mailLink}.</> : <>contacte directement ton club.</>}
      </p>

      <h2>Durée de conservation</h2>
      <p>Aucune suppression automatique de ces données n&apos;est programmée.</p>
    </LegalPage>
  );
}
