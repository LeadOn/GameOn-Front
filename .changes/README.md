# Fragments de changelog

Chaque pull request qui change quelque chose **pour les joueurs** ajoute ici un fichier Markdown
(nom libre en kebab-case, par exemple `filtre-par-saison.md`) :

```markdown
---
kind: feature
scope: stats
---

Les statistiques se filtrent maintenant par saison.
```

- `kind` (obligatoire) : `feature` (nouveauté), `improvement` (amélioration) ou `fix` (correction).
- `scope` (facultatif) : la zone du site touchée, en minuscules (`a-z`, `0-9`, tirets, 40 caractères
  au plus), par exemple `matchs`, `tournois`, `stats`, `profil`.
- Le texte : en français, écrit pour un joueur (ni nom de composant, ni « refacto »), une à trois
  phrases, 1 000 caractères au plus. Markdown simple : `**gras**`, `*italique*`, `` `code` ``,
  `[lien](https://…)`, paragraphes séparés par une ligne vide.

Une pull request peut ajouter plusieurs fragments, ou aucun si rien ne change pour les joueurs (on
coche alors « aucun impact joueur » dans la pull request). Un changement fait dans l'API que les
joueurs remarquent s'écrit ici aussi : l'API n'a pas de changelog.

```bash
npm run changelog:check                          # valide les fragments
npm run changelog:check -- --base origin/main    # et exige que la branche en ajoute un
```

À la release, `npm run changelog:release` les verse dans `changelog.json` (affiché dans le site) et
`CHANGELOG.md`, puis les supprime. Voir « Release » dans `AGENTS.md`.
