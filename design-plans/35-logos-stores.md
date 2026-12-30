# 35. Envoyer les gens vers l'application mobile

Statut : **validé le 31/12/2026 et codé**. À fusionner après le plan 34 (même cadre de page).

L'app est publique sur l'App Store et sur Google Play depuis la 1.0.11. Rien sur le site ne le disait.

## Décisions

- Logos officiels en français, en bas de **toutes** les pages publiques d'un club, sous le formulaire de `/login`, et sur `/support`.
- iPhone : App Store. Android : Google Play. Ordinateur : les deux. Choix fait par le serveur, sans clignotement.
- Bannière de Safari (Smart App Banner) sur iPhone.
- « Ajouter à l'écran d'accueil » disparaît (accord du club) : deux propositions d'installation embrouillent. Les raccourcis déjà installés restent.
- Rien sur `/public/{club}/auth/…` : l'app ouvre elle-même cette page pour se connecter.

## Non prévu ici

Lien vers l'app dans les emails (ball-manager-back), QR code sur ordinateur.
