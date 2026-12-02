# Conception et user stories — Perte de focus à la saisie dans les feuilles (Sheet)

## Constat

Écran « Tâches coachs » → « Nouvelle tâche » : à chaque touche pressée dans un champ, le focus quitte le champ. Il faut recliquer à la souris pour continuer à taper.

## Analyse de la cause

`Sheet` (`src/components/ui/Sheet.tsx`) gère le focus dans un `useEffect` dépendant de `[open, onClose]` :

- à l'ouverture : mémorise l'élément actif, bloque le défilement, **donne le focus au panneau** ;
- au nettoyage : retire les écouteurs, restaure le défilement, **rend le focus à l'élément mémorisé** (le bouton d'ouverture).

Or les appelants passent un `onClose` en ligne (`() => setForm(null)`), recréé à chaque rendu. Chaque frappe met à jour l'état du formulaire, donc re-rend le parent, donc change l'identité de `onClose`, donc **ré-exécute l'effet** : le nettoyage renvoie le focus au bouton d'ouverture, puis l'effet le donne au panneau. Le champ n'a plus le focus.

Le défaut n'est pas propre à l'écran des tâches : il touche tous les `Sheet` contenant un champ et appelés avec un `onClose` non mémoïsé (14 usages). `ConfirmDialog` a la même structure avec `onCancel`, protégée aujourd'hui seulement parce que `useConfirm` mémoïse ses callbacks.

## Options étudiées

| Option | Verdict |
|---|---|
| A. Mémoïser `onClose` chez chaque appelant (`useCallback`) | Rejetée : 14 sites à corriger, fragile, le piège reste ouvert pour le prochain appelant. |
| B. Dépendre de `[open]` seul et masquer le lint | Rejetée : le gestionnaire Échap utiliserait un `onClose` périmé. |
| C. Garder la dernière valeur de `onClose` dans une ref ; l'effet ne dépend que de `open` | **Retenue** : corrige tous les appelants d'un coup, contrat du composant inchangé, pas de dérogation au lint. |

## Conception retenue

- Nouveau hook `useLatestRef(value)` (`src/components/ui/useLatestRef.ts`) : une ref mise à jour après chaque rendu (pas d'écriture pendant le rendu, conforme à `react-hooks/refs`).
- `Sheet` et `ConfirmDialog` : l'effet de gestion du focus, du défilement et des touches ne dépend plus que de `open`. Échap appelle `onCloseRef.current`.
- Contrat conservé : focus déplacé dans le panneau **une seule fois** à l'ouverture, restauré à la fermeture, Échap ferme, défilement du fond bloqué.
- Aucun changement visuel ni d'API.

## User stories

### US-001 — Saisir sans perdre le focus
**En tant que** gestionnaire du club, **je veux** pouvoir taper un texte complet dans un champ d'une feuille (nouvelle tâche, précisions, etc.) **afin de** ne pas avoir à recliquer après chaque caractère.

Critères d'acceptation :
- Pendant la frappe, le champ garde le focus, sur tous les champs de l'écran « Nouvelle tâche » et « Modifier la tâche ».
- La valeur saisie est conservée caractère après caractère.
- Vrai pour toute feuille de l'application, pas seulement celle des tâches.

### US-002 — Comportement d'accessibilité des feuilles inchangé
**En tant que** utilisateur au clavier ou avec un lecteur d'écran, **je veux** que la feuille garde son comportement de dialogue **afin de** ne pas subir de régression.

Critères d'acceptation :
- À l'ouverture, le focus va au panneau une seule fois.
- À la fermeture, le focus revient à l'élément qui avait ouvert la feuille.
- Échap ferme la feuille ; c'est toujours la dernière version de `onClose` qui est appelée.
- Le défilement du fond est bloqué à l'ouverture et restauré à la fermeture.

### US-003 — Non-régression garantie par les tests
**En tant que** développeur, **je veux** quelques tests ciblés qui échouent si l'effet de focus se ré-exécute à chaque rendu **afin d'**éviter le retour du défaut, sans alourdir la suite.

Critères d'acceptation (volontairement minimaux, un test par risque du correctif) :
- `Sheet` : le focus reste dans le champ malgré un `onClose` recréé à chaque rendu ; Échap appelle la dernière version de `onClose`.
- `ConfirmDialog` : le focus n'est pas volé quand `onCancel` est recréé.
- `CoachTasksManager` : frappe dans « Tâche » sans perte de focus (l'écran signalé).
