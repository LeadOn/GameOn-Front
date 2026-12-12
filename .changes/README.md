# Fragments de changelog

Chaque pull request qui change quelque chose **pour les joueurs** ajoute ici un fichier Markdown
(nom libre en kebab-case, par exemple `filtre-par-saison.md`) :

```markdown
---
kind: feature
scope: stats
---

Vous pouvez maintenant choisir la saison dont vous voulez voir les statistiques.
```

- `kind` (obligatoire) : `feature` (nouveauté), `improvement` (amélioration) ou `fix` (correction).
- `scope` (facultatif) : la partie du site concernée, telle qu'un joueur la nomme, en minuscules
  (`a-z`, `0-9`, tirets, 40 caractères au plus) : `accueil`, `matchs`, `tournois`, `stats`,
  `profil`. Elle s'affiche en pastille à côté du texte. Sans `scope` pour un changement qui touche
  tout le site.
- Le texte : une à trois phrases, 1 000 caractères au plus. Markdown simple : `**gras**`,
  `*italique*`, `[lien](https://…)`, paragraphes séparés par une ligne vide.

## Écrire pour un joueur

Le changelog s'affiche dans le site, dans la fenêtre « Quoi de neuf » : il est lu par les joueurs du
crew, pas par des développeurs. Chaque texte doit se comprendre sans rien connaître au code.

- **Dire ce que le joueur voit ou peut faire**, pas comment c'est fait : l'écran, le bouton, le
  résultat. Vouvoyer, comme le reste du site.
- **Aucun terme technique** : ni nom de composant, de page interne, de fichier ou de bibliothèque,
  ni « refacto », « API », « cache », « mise à jour des dépendances ». Un changement purement
  technique, sans effet visible (code réorganisé, dépendances, tests, performances imperceptibles),
  n'a **pas** de fragment.
- **Une correction raconte le problème tel que le joueur l'a vécu** : « Le classement d'un tournoi
  ne disparaît plus après la phase de poules », pas « Fix du calcul des standings ».
- **Pas de code** : pas de `` `…` ``, pas de nom de variable.

| À éviter                                         | À écrire                                                                         |
| ------------------------------------------------ | -------------------------------------------------------------------------------- |
| Refacto du composant de création de match.       | _(pas de fragment : rien ne change pour les joueurs)_                            |
| Ajout du param `seasonId` sur l'appel des stats. | Vous pouvez maintenant choisir la saison dont vous voulez voir les statistiques. |
| Fix du 404 sur `/fifa/details/:id` quand id = 0. | La page d'un match s'ouvre de nouveau depuis les résultats de l'accueil.         |
| Mise en cache du ticker pour réduire les appels. | Les derniers scores s'affichent plus vite en haut de la page.                    |

`npm run changelog:check` refuse les termes techniques les plus courants et le code ; il ne remplace
pas une relecture : demandez-vous si un joueur qui n'a jamais vu le code comprendrait la phrase.

Une pull request peut ajouter plusieurs fragments, ou aucun si rien ne change pour les joueurs (on
coche alors « aucun impact joueur » dans la pull request). Un changement fait dans l'API que les
joueurs remarquent s'écrit ici aussi, du point de vue du joueur : l'API n'a pas de changelog.

```bash
npm run changelog:check                          # valide les fragments
npm run changelog:check -- --base origin/main    # et exige que la branche en ajoute un
```

À la release, `npm run changelog:release` les verse dans `changelog.json` (affiché dans le site) et
`CHANGELOG.md`, puis les supprime. Voir « Release » dans `AGENTS.md`.
