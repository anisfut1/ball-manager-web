import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, supportEmail } from "@/features/legal/LegalPage";

export const metadata: Metadata = { title: "Confidentialité · Ball Manager", description: "Données traitées par Ball Manager (site, app iPhone et Android), et vos droits." };

/**
 * Politique de confidentialité : décrit UNIQUEMENT ce que fait le code
 * (données, durées, sous-traitants techniques). À faire relire avant la
 * publication sur l'App Store (docs/MOBILE_WEB_SUPPORT.md).
 */
export default function PrivacyPage() {
  const email = supportEmail();
  return (
    <LegalPage title="Confidentialité" updated="décembre 2026">
      <p>
        Ball Manager aide les clubs de basket à organiser la vie de leurs équipes : matchs, entraînements, convocations, tables de marque et dérogations. Le site et l&apos;app, sur iPhone et Android, utilisent les mêmes données, gérées par ton club.
      </p>

      <h2>Les données utilisées</h2>
      <ul>
        <li>Fiche licencié fournie par le club : nom, prénom, date de naissance, numéro de licence, sexe, catégorie, équipe, et si le club les a saisis, email, téléphone et photo.</li>
        <li>Si tu crées un compte : ton adresse e-mail, ton mot de passe et les licenciés que tu suis.</li>
        <li>Tes réponses : disponibilités, réponses aux convocations, présences aux entraînements, messages des demandes de dérogation.</li>
        <li>Résultats et statistiques des matchs, issus de la FFBB (calendrier, feuilles de marque).</li>
        <li>Données techniques de l&apos;app : tes sessions de connexion, la version de l&apos;app et, si tu actives les notifications, un identifiant de notification fourni par Apple (iPhone) ou par Google (Android). Cet identifiant n&apos;est créé qu&apos;une fois connecté, et seulement si les notifications sont autorisées.</li>
      </ul>

      <h2>Pas de suivi publicitaire</h2>
      <p>Aucune publicité, aucun outil de mesure d&apos;audience, aucun suivi entre applications ou sites. Les données ne sont ni vendues ni partagées à des fins commerciales.</p>

      <h2>Connexion</h2>
      <p>
        Tu te connectes avec un compte : ton adresse e-mail et un mot de passe. Les liens personnels envoyés auparavant par le club s&apos;arrêtent le 31 janvier 2027. Sur ton téléphone, la session est rangée dans le stockage sécurisé du système. Avec un lien personnel, Ball Manager ne conserve qu&apos;une empreinte de la session. Elle expire après 180 jours sans utilisation, et la déconnexion la désactive aussitôt.
      </p>

      <h2>Notifications</h2>
      <p>
        Les notifications sont facultatives, sur iPhone comme sur Android. Selon ton téléphone, une autorisation t&apos;est demandée une seule fois, après ta connexion. Leur texte reste court et ne contient aucun nom. Tu peux les couper dans les réglages de ton téléphone. Te déconnecter les arrête aussi sur ce téléphone, même sans réseau : l&apos;arrêt est confirmé dès que le téléphone retrouve une connexion.
      </p>

      <h2>Mineurs</h2>
      <p>
        Beaucoup de licenciés sont mineurs. Avec un compte, on retrouve un licencié par son nom et on déclare que c&apos;est soi-même ou son enfant. Sans preuve, la demande doit être validée par le club avant de donner accès ; le club peut aussi retirer un rattachement.
      </p>
      <p>
        Sur les pages publiques du club, un visiteur sans compte voit les joueurs sous la forme « prénom + initiale du nom », sans photo. Il ne peut pas ouvrir la fiche d&apos;un mineur. Ces pages (fiches joueurs, détail des matchs, classement des tables) ne sont pas indexées par les moteurs de recherche.
      </p>
      <p>
        Les membres connectés du club, avec un compte confirmé, un lien personnel ou un accès d&apos;administration, voient les noms complets et les équipes. Le téléphone, la date de naissance et l&apos;adresse e-mail complète ne sont jamais montrés aux autres familles.
      </p>
      <p>
        Les photos ne sont visibles que par les membres du club autorisés, jamais par un visiteur non connecté. La photo d&apos;un mineur, ou d&apos;un licencié sans date de naissance, n&apos;est visible que par son équipe, ses coachs, les admins du club et les comptes rattachés à sa fiche. Les liens vers les photos sont temporaires.
      </p>

      <h2>Hébergement et prestataires techniques</h2>
      <ul>
        <li>Base de données : Supabase (Union européenne – Irlande).</li>
        <li>Site : Vercel (fonctions hébergées à Dublin).</li>
        <li>API : Railway (Union européenne – Amsterdam).</li>
        <li>Mises à jour de l&apos;app : Expo (prestataire basé aux États-Unis). Il reçoit la version de l&apos;app et du système, un identifiant propre à l&apos;installation et l&apos;adresse IP du téléphone, jamais ton nom ni ton e-mail.</li>
        <li>Emails : Resend (prestataire basé aux États-Unis).</li>
        <li>Notifications : Apple (Apple Push Notification service) sur iPhone, Google (Firebase Cloud Messaging) sur Android.</li>
      </ul>

      <h2>Supprimer ton compte</h2>
      <p>
        Tu peux le faire sur le site, dans l&apos;app, ou le demander par e-mail. La fiche licencié du club est conservée. Détails :{" "}
        <Link className="font-medium text-accent-text underline" href="/suppression-compte">Suppression de compte</Link>.
      </p>

      <h2>Tes droits</h2>
      <p>
        Tu peux demander l&apos;accès, la correction ou la suppression de tes données. La fiche sportive reste gérée par le club.{" "}
        {email ? (
          <>
            Écris à <a className="font-medium text-accent-text underline" href={`mailto:${email}`}>{email}</a> ou contacte directement ton club.
          </>
        ) : (
          <>Contacte directement ton club.</>
        )}
      </p>
      <p>Ball Manager est édité par Rida Messaoudene. Tu peux aussi adresser une réclamation à la CNIL (cnil.fr).</p>
    </LegalPage>
  );
}
