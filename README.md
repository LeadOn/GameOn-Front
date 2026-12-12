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
  <img alt="Version" src="https://img.shields.io/badge/version-9.0.0-1fa8e6" />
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
real design system. GameOn! has not, yet: the `features/modernizing` branch is where it catches up.

## ⚽ What it does

| | |
| --- | --- |
| **Accueil** `/` | The crew's scoreboard: the last match in big LED digits, your games to play, the featured tournament's standings, your season (wins, draws, losses, goals, last 20 results as dots), and the latest results. |
| **Matchs** `/fifa` | The match feed as a scoreboard, grouped by day, filterable by number of games, platform and date range, with the crew's players beside it; a match page with the score, the players, the highlights and, for a planned game, the score declaration. |
| **Déclarer un match** `/fifa/create` | A scoreboard to fill: the score in LED digits, each side's club and players, the platform and when it was played — any signed-in player can record a game. |
| **Tournois** `/fifa/tournaments` | Every tournament with its state (brouillon, planifié, qualifications, en cours, clôturé); a tournament page with its rules, sign-up with a club, the standings, my games to play, the planned and played games and the Challonge bracket of phase 2. |
| **Stats globales** `/fifa/global-stats` | Games played, the best and the worst player. |
| **Profils** `/player/:id`, `/player/me` | A player's FIFA record; on your own page, your nickname, full name and picture, your theme, the admin shortcuts and sign-out. |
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
- **Tests:** Vitest via `@angular/build:unit-test` (one spec so far: the route guard), UI checks
  with the Playwright MCP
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

The full set of rules for contributors and AI agents lives in
[`.agents/instructions.base.md`](.agents/instructions.base.md).

## 🔑 Authentication

Keycloak runs in the browser: `check-sso` on load, a silent check through
`public/assets/silent-check-sso.html`, `offline_access` so a returning player stays signed in, and
automatic token refresh with a 30-minute inactivity timeout. Tokens are persisted in `localStorage`
(`gameon-offline-tokens`) to survive a closed tab.

The bearer token is only attached to requests whose URL matches the API origins declared in
`app.module.ts` (`localhost:5184` and `gameon-api.valentinvirot.fr`); a new environment needs a new
condition there. Routes ask for a realm role: `default-roles-gameon` for any player,
`gameon_admin` for the admin area. The API checks the roles again on every call.

## 🩺 Audit (December 2026)

The audit ran on version 8.0.2, which built cleanly with no `npm audit` vulnerability; version 9.0.0
fixes most of what it found. In order of impact:

| Area | Finding |
| --- | --- |
| Bundle | ~~`AdminModule` is imported eagerly in `AppModule`, so the admin area ships in the initial bundle (942 kB raw / 216 kB transferred; the lazy admin chunk is 94 bytes).~~ Fixed in v9: the admin area is lazy again (initial 819 kB raw / 193 kB transferred, admin chunk 123 kB). |
| Security | The `offline_access` refresh token is kept in `localStorage`, readable by any script on the origin; nginx sends no Content-Security-Policy. |
| Correctness | ~~Unknown URLs render the home page instead of a 404.~~ Fixed in v9: a "Page introuvable" page in the scoreboard style. |
| UX | ~~Errors are reported with `alert()` (35) and `confirm()` (7) outside the redesigned pages; no shared error handling or toasts.~~ Fixed in v9: every page reports errors inline and confirms on the page; none of `alert()`, `confirm()` or a modal is left. |
| Design | ~~No design system yet: two legacy token families (`bgDark`, `customGreen`… and `mp*`) still used by the pages, a mis-declared self-hosted font, an unused Flowbite plugin.~~ Fixed in v9: every page uses the v9 tokens only; the legacy tokens and classes, the Chillax, Space Grotesk and Instrument Sans fonts and the Flowbite plugin (with `tailwind.config.js`) are gone. |
| Quality | ~~No unit test, no subscription teardown.~~ The redesigned pages tear their subscriptions down and the route guard has a spec; still open: few tests, 23 `any`. |
| Ops | ~~`.nvmrc` pins Node 23 (end-of-life), the Dockerfile uses an unpinned `node:alpine`,~~ Fixed in v9: Node 26.15.0 LTS in both, nginx pinned to the stable 1.30 line. Still open: the nginx image runs as root and has no health check. |

The details and the agreed way to fix each one are in the "Known Gaps" section of the instructions.

## 🗺️ Roadmap: modernizing

1. ~~Audit the codebase, rewrite the instructions and this README~~ (done on `features/modernizing`).
2. ~~A new design system~~: "Tableau d'affichage", the stadium LED scoreboard, and its logo (done).
3. ~~The public layout~~ (done): score ticker, sticky header, footer linking JungleDiff and
   PeekDiff, mobile tab bar with a central "declare a match" button. Tailwind only.
4. Apply it page by page, fixing the known gaps on the way (lazy admin, real 404, toasts instead of
   `alert()`, a single font stack, tests).
   - ~~Home `/`~~ (done): built after the approved mockups, every panel with its own loading,
     empty and error state; the League of Legends banner and its assets are gone.
   - ~~Profile page `/player/me`~~ (done): identity form with picture preview and inline errors,
     theme choice, admin shortcuts, sign-out that also forgets the stored session.
   - ~~Match feed `/fifa`~~ (done): games grouped by day on shared scoreboard lines, filters folded
     on mobile with an inline date-range check, the crew's players beside it.
   - ~~Match sheet `/fifa/details/:id`~~ (done): scoreboard, score declaration confirmed on the
     page, line-ups, highlights with safe links, admin edit and delete, a "match not found" state.
   - ~~Player page `/player/:id`~~ (done): season record in LED digits and dot bars, season and
     platform switches, favourite teams, last 20 games with the form; no more `alert()`.
   - ~~Global stats `/fifa/global-stats`~~ (done): games ever played in LED digits, the current
     season's best and worst player with their record, and an honest empty state.
   - ~~Tournaments list `/fifa/tournaments`~~ (done): to come or running, then closed, with logo,
     dates, winner and state.
   - ~~Tournament page `/fifa/tournaments/:id`~~ (done): winner, rules, sign-up with inline
     errors and no reload, phase 1 standings, Challonge bracket restricted to `challonge.com`,
     games grouped by phase.
   - ~~Declare a match `/fifa/create`~~ (done): LED score inputs, clubs checked against the list,
     players picked per side, remembered platform, date of the game; fixes the second score
     being bound to the first and the hidden required date.
   - ~~Release notes removed~~ (done): the changelog page, the home's "Nouveautés" panel and the
     admin editor are gone, the release notes being decommissioned.
   - ~~Admin shell and dashboard~~ (done): the admin area moves onto the board (LED logo, ruled
     side navigation), its dashboard shows the counts in LED digits and the last games to edit.
   - ~~Admin players, seasons, platforms~~ (done): searchable player list, player editor with an
     explicit warning before unlinking an account, current season marked, platform rename.
   - ~~Admin games, highlights~~ (done): filtered game list, game editor with LED scores, clubs
     checked against the list and an inline delete confirmation; read-only highlights.
   - ~~Admin tournaments~~ (done): list, short creation form, one page per tournament with its
     settings, logo, players and phase 1 actions, inline confirmations; saving no longer erases
     the logo.
   - ~~Admin clean-up~~ (done): the admin area loads lazily again, and the six shared components
     nothing used anymore (spinners, modal, alerts, old page header, arrow button) are gone.
   - ~~Unboxed board~~ (done): the redesigned pages drop their bordered cards and frosted bars;
     sections sit on one board, split by 1 px rules.
   - ~~Style clean-up~~ (done): `styles.css` keeps only the v9 tokens; the legacy and `mp*`
     tokens, the old card and skeleton classes and three unused font families are gone.
   - ~~Flowbite~~ (done): the plugin and `tailwind.config.js` are gone (stylesheet 85 → 45 kB);
     `styles.css` keeps a small base block for form controls (no native chrome, select chevron).
   - ~~Real 404~~ (done): any unknown address, under `/fifa` and `/admin` too, shows a
     "Page introuvable" page with the address asked for and links back.
   - ~~Admin identity~~ (done): the admin area reads as "la régie": a pink rule and "Admin" plate
     in the header, a "Prod" light, numbered sections with a pink bar on the active one, a
     breadcrumb above each page and a status bar naming the API the admin writes to.
   - ~~Quick wins~~ (done): the unused images are gone, and the player page loads lazily in its
     own chunk (initial bundle 769 → 749 kB raw).
   - ~~Audit fixes, batch 1~~ (done): the route guard matches whole role names (a role merely
     containing `gameon_admin` opened the admin area) and has the first spec; sign-out goes
     through `keycloak.logout()` (no more broken URL or Keycloak confirmation page); no
     undefined stats in the store; `noUncheckedIndexedAccess`; the Challonge iframe is
     sandboxed; a new page opens at the top; the skip link no longer reloads the app; LF line
     endings enforced by `.gitattributes`.
   - Next: the remaining known gaps (tests, CSP and self-hosted fonts, server-side sign-in), the
     nginx and Docker hardening, then the move to standalone components, signals and zoneless.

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
npm audit --omit=dev
npm run sync:rules:check
```

Any change to the interface is also checked in a real browser with the Playwright MCP
(`.mcp.json`) against `npm start`.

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

## 🤖 AI Instructions Synchronization

`.agents/instructions.base.md` is the **single source of truth**. `CLAUDE.md`, `.cursorrules`,
`.windsurfrules`, `.github/copilot-instructions.md` and `.agents/AGENTS.md` are generated from it and
are never edited by hand:

```bash
npm run sync:rules         # regenerate
npm run sync:rules:check   # fail if a generated file has drifted
```

Any major change to the architecture, the stack or the features updates the source and this README
together.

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
