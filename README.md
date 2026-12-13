<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./public/assets/img/brand/gameon-logo-dark.svg" />
    <img src="./public/assets/img/brand/gameon-logo-light.svg" alt="GameOn!" width="420" />
  </picture>
</p>

<h1 align="center">GameOn!</h1>

<p align="center">
  <strong>Les matchs, les tournois et l'histoire du crew.</strong><br />
  FIFA / EA FC games declared between colleagues, in-house tournaments with their bracket,
  player profiles and the crew's season records.
</p>

<p align="center">
  <a href="https://gameon.valentinvirot.fr">gameon.valentinvirot.fr</a> ·
  <a href="https://junglediff.fr">JungleDiff</a> ·
  <a href="https://val.junglediff.fr">PeekDiff</a> ·
  <a href="https://github.com/LeadOn/GameOn-API">GameOn API</a> ·
  <a href="https://gameon-api.valentinvirot.fr/swagger">Swagger</a>
</p>

<p align="center">
  <img alt="Version" src="https://img.shields.io/badge/version-9.2.0-1fa8e6" />
  <img alt="Angular" src="https://img.shields.io/badge/Angular-22.3-DD0031?logo=angular&logoColor=white" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white" />
  <img alt="Tailwind CSS" src="https://img.shields.io/badge/Tailwind_CSS-4.3-06B6D4?logo=tailwindcss&logoColor=white" />
  <img alt="Keycloak" src="https://img.shields.io/badge/auth-Keycloak-4D4D4D?logo=keycloak&logoColor=white" />
  <img alt="PWA" src="https://img.shields.io/badge/PWA-service_worker-5A0FC8?logo=pwa&logoColor=white" />
</p>

GameOn! is where the GameOn! platform started: a French site for a closed group of colleagues and
friends, "the crew", to keep score of the FIFA matches played at the office and of the tournaments
organised around them. It reads and writes through the [GameOn API](https://github.com/LeadOn/GameOn-API)
and signs players in with Keycloak.

League of Legends and Valorant used to live here too. Since version 8.0.0 they have their own sites,
[JungleDiff](https://junglediff.fr) and [PeekDiff](https://val.junglediff.fr), which have grown a
real design system. Since version 9.0.0 GameOn! has its own: "Tableau d'affichage", the stadium LED
scoreboard.

## ⚽ What it does

| | |
| --- | --- |
| **Accueil** `/` | The crew's scoreboard: the last match in big LED digits, your games to play, the featured tournament's standings, your season (wins, draws, losses, goals, last 20 results as dots), and the latest results. |
| **Matchs** `/fifa` | The match feed as a scoreboard, grouped by day, filterable by number of games, platform and date range, with the crew's players beside it; a match page with the score, the players, the highlights and, for a planned game, the score declaration. |
| **Déclarer un match** `/fifa/create` | A scoreboard to fill: the score in LED digits, each side's club and players, the platform and when it was played — any signed-in player can record a game. |
| **Tournois** `/fifa/tournaments` | Every tournament with its state (brouillon, planifié, qualifications, en cours, clôturé); a tournament page with its rules, sign-up with a club, the standings, my games to play, the planned and played games and the Challonge bracket of phase 2. |
| **Stats globales** `/fifa/global-stats` | Games played, the best and the worst player. |
| **Profils** `/player/:id`, `/player/me` | A player's FIFA record; on your own page, your nickname, full name and picture, your theme, the admin shortcuts and sign-out. |
| **Nouveautés** `/changelog` | The player changelog: a "Quoi de neuf" window on the first load of a new version, and the whole history on its page, linked from the footer. |
| **Admin** `/admin` | For `gameon_admin` holders: platforms, players, seasons, FIFA games, highlights, tournaments (phase 1 generation and scoring, logos). |

The site is in French, dark by default with a light theme, and installable as a PWA.

## 🧭 Ecosystem

```mermaid
flowchart LR
  subgraph Crew
    B[Browser / PWA]
  end
  B -->|HTTPS| G["GameOn!<br/>Angular 22 SPA, nginx"]
  G -->|"REST + bearer"| A["GameOn API<br/>.NET"]
  G -->|"OIDC, check-sso"| K[Keycloak]
  J["JungleDiff<br/>(League of Legends)"] --> A
  P["PeekDiff<br/>(Valorant)"] --> A
  J -. same realm .- K
  P -. same realm .- K
  A --> DB[(SQL Server)]
  A --> R[Riot Games API]
```

- **GameOn! is a static SPA.** nginx serves the build; the browser calls the API directly with the
  Keycloak access token attached by `keycloak-angular`'s interceptor.
- **One API, three fronts.** The GameOn API owns players, seasons, FIFA games and tournaments, plus the LoL and Valorant domains that JungleDiff and PeekDiff read.
- **One account.** The three sites share the `gameon` Keycloak realm.

## 🚀 Technology Stack

- **Framework:** Angular 22.3, NgModule-based (`standalone: false`), built with `@angular/build`
  (esbuild); `fifa` and `admin` are lazy-loaded
- **Language:** TypeScript ~6.0, `strict` and `noUncheckedIndexedAccess`
- **Styling:** Tailwind CSS v4 (`@tailwindcss/postcss`), `tailwindcss-animated`, tokens in
  `src/styles.css` (no `tailwind.config.js`), classes sorted by `prettier-plugin-tailwindcss`
- **State:** `@ngrx/store` for the signed-in player and their stats; everything else is component state
- **Auth:** `keycloak-angular` 22 / `keycloak-js` 26, `check-sso` with `offline_access`
- **Icons:** Font Awesome (solid)
- **PWA:** `@angular/service-worker` (production builds), web manifest under `public/assets/favicon/`
- **Brand:** the LED shield logo (v9) in `public/assets/img/brand/`, see [Branding](#branding)
- **Tests:** Vitest via `@angular/build:unit-test` (specs: the route guard, the changelog
  utilities), UI checks with the Playwright MCP
- **Container:** Node 26.15.0 (build) + nginx 1.30 (serve), port 80

## 📂 Architecture

```
src/app/
  app.module.ts          Keycloak, bearer interceptor, NgRx, French locale, service worker
  core/                  auth guard, Keycloak token persistence, SafePipe, NgRx store
  routes/
    home/                landing page and its components (eager)
    fifa/                feed, match, create, global stats, tournaments (lazy); player/ is its
                         own lazy chunk for /player/:id
    profile/
  admin/                 admin area with its own layout, services and DTOs (lazy)
  shared/
    layouts/             public shell (score ticker, header, footer, mobile tab bar)
    components/          reusable UI pieces, declared in SharedModule
    services/            GameOn<Domain>Service, one per API controller
    classes/             DTO classes mirroring the API payloads
```

The full set of rules for contributors and AI agents lives in [`AGENTS.md`](AGENTS.md).

## 🔑 Authentication

Keycloak runs in the browser: `check-sso` on load, a silent check through
`public/assets/silent-check-sso.html`, `offline_access` so a returning player stays signed in, and
automatic token refresh with a 30-minute inactivity timeout. Tokens are persisted in `localStorage`
(`gameon-offline-tokens`) to survive a closed tab.

The bearer token is only attached to requests whose URL matches the API origins declared in
`app.module.ts` (`localhost:5184` and `gameon-api.valentinvirot.fr`); a new environment needs a new
condition there. Routes ask for a realm role: `default-roles-gameon` for any player,
`gameon_admin` for the admin area. The API checks the roles again on every call.

## ⚙️ Configuration

| File | API | Keycloak client |
| --- | --- | --- |
| `src/environments/environment.ts` | `http://localhost:5184` | `gameon-front-dev` |
| `src/environments/environment.prod.ts` | `https://gameon-api.valentinvirot.fr` | `gameon-front` |

Both point at `https://auth.valentinvirot.fr`, realm `gameon`. The production file replaces the dev
one at build time (`fileReplacements` in `angular.json`).

## ✅ Checks

There is no CI pipeline; run these before a deploy:

```bash
npm run build
npm test -- --watch=false
npx prettier --check "src/**/*.{ts,html,css}"
npm audit --omit=dev
npm run changelog:check -- --base main
```

Any change to the interface is also checked in a real browser with the Playwright MCP
(`.mcp.json`) against `npm start`.

## 📝 Player changelog

What changes for the players is written as the work lands, one Markdown fragment per change in
[`.changes/`](.changes/README.md), and ships with the front: no API, no database. The API has no
changelog any more, so a change made there that players notice is written here too. Fragments are
written for ordinary players, never for developers: what they see or can now do, in plain French,
with no technical term and no code (`changelog:check` refuses the most common ones); a purely
technical change gets none. The rules and examples are in [`.changes/README.md`](.changes/README.md).

```markdown
---
kind: feature        # feature, improvement or fix
scope: stats         # optional
---
Les statistiques se filtrent maintenant par saison.
```

`tools/changelog/changelog.mjs` (no dependency) has three commands:

| Command | What it does |
| --- | --- |
| `npm run changelog:check` | Validates every fragment; `-- --base main` also requires the branch to add one (`--allow-empty` when nothing changes for the players). |
| `npm run changelog:release` | Turns the fragments into a release (the `package.json` version, or `-- <version>`; `--title "…"`) at the top of `changelog.json` and `CHANGELOG.md`, then deletes them. |
| `npm run changelog:notes -- <version>` | Prints that release's Markdown, for `gh release create <version> --notes-file -`. |

A release: `npm version <version> --no-git-tag-version` bumps the version and runs
`changelog:release` through the `version` hook; then the README badge, a `chore: release <version>`
commit, the merge, and the tag with its GitHub release. The steps are in [`AGENTS.md`](AGENTS.md).

`changelog.json` is bundled with the app. On the first load of a new version a "Quoi de neuf" dialog
shows what the player has not seen yet (`localStorage` key `gameon.changelog.lastSeenVersion`), and
`/changelog` keeps the whole history.

## 🐳 Container

```bash
docker build -t gameon-front .
docker run --rm -p 8080:80 gameon-front
```

The image builds with `npm ci && npm run build` and serves
`dist/gameon-front/browser` with nginx: SPA fallback to `index.html`, no cache on `index.html` and
the service worker files, and the right MIME type for the web manifest.

## 🎨 Branding

The v9 logo is a **LED shield**: the old logo's tricolour écusson and its three stars, redrawn on
the stadium scoreboard that inspires the redesign. The blue and pink halves are the two teams of a
match, the white `!` sits on the centre line and its dot is the shield's tip.

| Asset | Where |
| --- | --- |
| Logo, mark, compact shield, wordmark (SVG, dark and light) | `public/assets/img/brand/` |
| Favicons, app icons (any + maskable), Safari mask, Windows tile | `public/assets/favicon/`, `public/favicon.ico` |
| Generator (draws all of the above from one dot grid) | `tools/brand/generate_logo.py` |
| Approved mockups of the redesign | `docs/design/` |

Colours: panel `#0A0A0B`, unlit dot `#202026`, lit dot `#F2F2F2`, team 1 `#6A93FF`, team 2 `#FF6B9A`
(light variant: `#0A0A0B` ink, `#2F5BEA` and `#E0336E`).

Never edit those files by hand. Change the generator, then run it from the repository root:

```bash
python3 tools/brand/generate_logo.py --png
```

`--png` renders the PNG icons and `favicon.ico` (macOS, with Google Chrome and `sips`); without it
the script only rewrites the SVGs.

<p align="center">
  <img src="./docs/design/logo.png" alt="Logo sheet: the LED shield, its app icons and favicons" width="720" />
</p>

The redesign, "Tableau d'affichage" (the stadium LED scoreboard), is applied one step at a time.
Its reference mockups:

| Home, desktop | Home, mobile |
| --- | --- |
| <img src="./docs/design/accueil-desktop.png" alt="Home page mockup, desktop" width="520" /> | <img src="./docs/design/accueil-mobile.png" alt="Home page mockup, mobile" width="200" /> |

The design system sheet (tokens, type, components) is `docs/design/systeme.png`.

## 🤖 AI Instructions

[`AGENTS.md`](AGENTS.md) is the only instruction file, read by Codex, Cursor, Copilot, Windsurf
and most other agents; `CLAUDE.md` only imports it (`@AGENTS.md`) for Claude Code. Any change to the
stack, the architecture, a convention or a feature updates `AGENTS.md` and this README together.

## Development

```bash
# Install dependencies (Node version in .nvmrc)
npm ci

# Dev server on http://localhost:4200 (expects the API on http://localhost:5184)
npm start

# Production build into dist/gameon-front
npm run build
```

---

<p align="center">
  Made by <a href="https://www.valentinvirot.fr">Valentin Virot</a>. Fork it and use it for your own crew,
  just credit the original somewhere on your site.
</p>
