<!-- Generated from .agents/instructions.base.md by `npm run sync:rules`. Do not edit by hand. -->

# Project Guidelines: GameOn!

## IMPORTANT META-RULE: Synchronization

At every major modification (adding a feature, technical change, design change), you MUST:

1. Edit `.agents/instructions.base.md` — the single source of truth — then run `npm run sync:rules`
   to regenerate `CLAUDE.md`, `.cursorrules`, `.windsurfrules`, `.github/copilot-instructions.md`
   and `.agents/AGENTS.md`. Never edit those five by hand; they are generated and will be
   overwritten.
2. Update `README.md` so it reflects the architecture, the current state and the ongoing work.

You are assisting with GameOn!, the original front-end of the GameOn! ecosystem: a French site where a
closed group of colleagues and friends ("the crew") track their FIFA / EA FC matches, run in-house
tournaments and follow the history of the platform. It reads and writes everything through the
GameOn API and signs players in with Keycloak. Production runs at `https://gameon.valentinvirot.fr`.

The League of Legends and Valorant parts that used to live here were moved out (version 8.0.0) to
their own sites: **JungleDiff** (`https://junglediff.fr`, Nuxt 4, design system "Canopée") and
**PeekDiff** (`https://val.junglediff.fr`). Both have since grown a real design system; GameOn! has
not, and is being modernised on the `features/modernizing` branch. Do not reintroduce LoL or
Valorant code here: link out to the sister sites instead.

## Technology Stack

- Angular 22.2 (`@angular/build:application`, esbuild), **NgModule-based** (not standalone)
- TypeScript ~6.0, `strict` on, `experimentalDecorators` on
- Tailwind CSS v4 through `@tailwindcss/postcss`, with a legacy `tailwind.config.js` loaded by
  `@config` in `src/styles.css` (it only registers the Flowbite plugin, which nothing uses)
- `tailwindcss-animated` for the `animate-fade` / `animate-*` utilities
- `@ngrx/store` (two slices, see "State")
- `keycloak-angular` 22 + `keycloak-js` 26 (OIDC in the browser, `check-sso`, `offline_access`)
- `@fortawesome/angular-fontawesome` (solid icons only)
- `@angular/service-worker` (PWA, production builds only)
- `@angular/cdk` (clipboard only)
- Vitest through `@angular/build:unit-test` (jsdom) — **no spec file exists yet**
- Node pinned by `.nvmrc` (v23.6.1, an odd, end-of-life release — see "Known Gaps")

## Language Policy

- Source code, identifiers and code comments are written in **English**.
- Everything a user reads stays **French**: labels, `alert()` texts, empty states, page titles.
- The locale is French app-wide: `registerLocaleData(localeFr)` and `LOCALE_ID = 'fr'` in
  `app.module.ts`, so `DatePipe`, `DecimalPipe` and friends format the French way.

## Features

Public area (`CommonLayoutComponent`, sidebar on desktop, bottom bar on mobile):

- `/` and `/home` — landing page, assembled in `routes/home/` from small components declared in
  `app.module.ts` (the home is **not** lazy): `home-header` (greeting, current season chip),
  `home-tournament-banner` (first featured tournament, over the generic `background.webp`; its
  "Classement" button links to the same tournament page as "Voir le tournoi", since no ranking view
  exists), `home-jungle-diff-banner` (promotes JungleDiff), `home-fifa-stats` (the signed-in
  player's season: win/draw/loss ring, recent form, goals), `home-matches-list` (last games) and
  `home-news-panel` (latest changelog). Data comes from `GET /common/home` plus the player's stats
  in the store.
- `/fifa` (lazy `FifaModule`) — the game feed with filters (count, platform, date range),
  `/fifa/global-stats` (games played, best and worst player), `/fifa/create` (declare a match,
  `default-roles-gameon` required), `/fifa/details/:id` (a match: score, players, highlights,
  score declaration for planned games, delete for admins), `/fifa/tournaments` and
  `/fifa/tournaments/:id` (a tournament: state pill, details, rules, sign-up with a FIFA team,
  players' table, my games to play, planned and played games, the Challonge bracket embedded in an
  `<iframe>` for phase 2). Each section of the tournament page remembers its collapsed state in
  `localStorage` (`gameon-tournament-show-*`).
- `/player/:id` — a player's FIFA profile (`FifaPlayerDetailsComponent`, declared in `FifaModule`
  but routed from the root router, see "Known Gaps").
- `/player/me` — the signed-in player's own page (`ProfilePageComponent`): nickname / full name,
  profile picture upload, theme preference, an admin shortcut for `gameon_admin`.
- `/changelog` — the release notes, newest first (`ChangelogCardComponent`).
- `**` — any unknown path renders the home page inside the layout (no real 404).

Admin area (`/admin`, `AdminModule`, own `AdminLayoutComponent`, realm role `gameon_admin`):

- dashboard (counts of platforms, players, seasons, FIFA games, tournaments, highlights),
- `fifa/games` (search, edit a game's teams, scores and players), `fifa/highlights`,
  `fifa/tournaments` (create, edit, generate phase 1, score phase 1, remove a player, upload a logo),
- `general/seasons`, `general/platforms`, `general/players` (rename, set the Keycloak id, archive),
- `changelog` (create, edit, publish release notes with new / updated / removed feature lists).

## Directory Layout

```
src/
  index.html            theme bootstrap script, Google Fonts, favicons, PWA manifest
  styles.css            Tailwind entry, @theme tokens, light overrides, .mp-card / .skeleton-*
  environments/         environment.ts (dev) / environment.prod.ts (swapped by fileReplacements)
  app/
    app.module.ts       root module: Keycloak, bearer interceptor, NgRx, locale, service worker
    app-routing.module.ts
    core/
      guards/auth.guard.ts                 canActivateAuthRole (keycloak-angular createAuthGuard)
      keycloak/                            offline-token persistence (localStorage)
      pipes/safe.pipe.ts                   bypassSecurityTrustResourceUrl (Challonge iframe)
      store/{actions,reducers}/            player + globalStats slices
    routes/
      home/ (+ components/)                landing page, eager
      fifa/ (+ components/, create/, details/, global-stats/, player/, tournaments/)   lazy
      profile/                             /player/me
      changelog/
    admin/                                 lazy, own layout, own services and DTOs (admin/shared/)
    shared/
      layouts/common-layout.component.*    public shell (sidebar, mobile bar, decorative orbs)
      components/                          arrow-btn, changelog-card, common-page-header,
                                           feedback-modal, fifa-stat, info-message, loading-spinner(-tiny),
                                           pill, player-card, player-team-list, success-alert, theme-toggle
      services/common/                     changelog, common (home + global stats), highlight,
                                           platform, player, theme
      services/fifa/                       fifateam, game, season, tournament
      classes/common/, classes/fifa/       plain DTO classes mirroring API payloads
      modules/shared.module.ts             declares + exports shared components, pipes, forms, router
public/
  assets/favicon/       favicons + site.webmanifest
  assets/fonts/         Chillax (self-hosted)
  assets/img/           logo, background.webp, fifa/teams/ (≈870 club crests, 12 MB), svg/
  assets/silent-check-sso.html
  riot.txt              Riot developer verification file, kept on purpose
images/                 README branding (logo, screenshot)
```

## Architecture Rules

### NgModules, not standalone

`angular.json` sets `standalone: false` for generated components, directives and pipes, and every
component carries `standalone: false`. Declare new components in the module of their area
(`AppModule` for the home, `FifaModule`, `AdminModule`, or `SharedModule` if reused) — do not
generate standalone components until the codebase is migrated as a whole.

Every component currently sets `changeDetection: ChangeDetectionStrategy.Eager` (Angular 22's name
for the former `Default` strategy, now that `OnPush` is the default). Keep it on existing
components; a new component may use `OnPush` only if all its state is signals or async-piped.

Templates already use the built-in control flow (`@if`, `@for`) — never `*ngIf` / `*ngFor`. A few
templates still contain `$safeNavigationMigration(...)`, a marker left by Angular's safe-navigation
migration; leave it unless you rewrite the expression.

### Routing and lazy loading

- `fifa` and `admin` are lazy (`loadChildren`). Each lazy routing module wraps its children in a
  layout component (`CommonLayoutComponent` for FIFA, `AdminLayoutComponent` for admin).
- Role gating: `canActivate: [canActivateAuthRole]` with `data: { role: '<realm role>' }`.
  `default-roles-gameon` means "any signed-in player", `gameon_admin` means admin. A route without
  `data.role` is refused outright by the guard. A refused visitor is sent to `/` (not to sign-in).

### Auth and API calls

- Keycloak is configured in `app.module.ts` (`provideKeycloak`, `onLoad: 'check-sso'`,
  `checkLoginIframe: false`, `scope: 'offline_access'`, auto-refresh with a 30 min inactivity
  timeout). `KeycloakOfflinePersistenceService` (injected eagerly by `AppComponent`) stores the
  access, refresh and id tokens in `localStorage` under `gameon-offline-tokens`, and
  `readStoredKeycloakTokens()` hands them back to `initOptions` on the next boot so a closed tab
  stays signed in.
- Bearer tokens are attached by `includeBearerTokenInterceptor`, restricted by two URL conditions
  in `app.module.ts`: `devCondition` (`http://localhost:5184`) and `prodCondition`
  (`https://gameon-api.valentinvirot.fr`). **If the API base URL changes or an environment is
  added, update these regexes too**, or requests silently go out unauthenticated.
- Services live in `shared/services/{common,fifa}` (admin ones in `admin/shared/services`), are
  named `GameOn<Domain>Service`, are `providedIn: 'root'` and call
  `environment.gameOnApiUrl + '/path'` with `HttpClient` directly. There is no shared API client,
  no error interceptor and no notification service: components subscribe with
  `subscribe(ok, err => { alert(...); console.error(err) })`. Follow that pattern until a shared
  client replaces it, but never leave an error unhandled.
- Images served by the API are built in templates from `environment.gameOnApiUrl`
  (`/player/{id}/pp` for profile pictures, tournament logos); components expose it as `apiUrl`.
- API reference: `https://gameon-api.valentinvirot.fr/swagger`, source in the `GameOn-API`
  repository. The API still carries the LoL and Valorant domains for JungleDiff / PeekDiff; this
  front only uses `/common`, `/player`, `/platform`, `/changelog`, `/highlight`, `/fifa/*` and
  `/admin/dashboard`.

### State

NgRx is wired with two reducers in `app.module.ts`: `player` (the signed-in `Player`) and
`globalStats` (`playerStatsReducer`, the player's first `PlatformStatsDto`). `AppComponent`
fills both at bootstrap when the visitor is signed in. Everything else is component state loaded in
`ngOnInit`; do not add a store slice for page data.

### DTOs

Classes under `shared/classes/` (and `admin/shared/classes/`) are plain TS classes with default
values, mirroring the API's JSON field for field (camelCase). `HttpClient.get<T>()` only casts: a
wrong field name silently reads `undefined`. When the API changes, check the payload against the
`GameOn-API` source before editing a class.

## Design (current state, to be replaced)

There is no design system yet. What exists is the accumulation of several passes:

- `src/styles.css` declares tokens in `@theme`: legacy names (`primary`, `primaryDark`, `bgLight`,
  `bgDark`, `secondary`, `customRed`, `customGreen`, `customYellow`, `frenchBlue`, `frenchRed`)
  and a newer `mp*` family (`mpText`, `mpGreen`, `mpBorder`, `mpSurfaceFrom`, …) used by the
  `.mp-card` / `.mp-panel` component classes. Light mode overrides a subset in `:root:not(.dark)`.
- **Dark is the default theme.** `index.html` reads `gameon-theme` from `localStorage` before first
  paint; `ThemeService` toggles the `.dark` class on `<html>`. Custom variants `dark:` and `light:`
  both exist (`@custom-variant` in `styles.css`).
- Fonts: Chillax (self-hosted, set as the default family), plus Space Grotesk and Instrument Sans
  from Google Fonts (`--font-heading`, `--font-body`).
- The public layout draws blurred coloured orbs behind the page (`common-layout.component.css`),
  hidden in light mode.
- Page content is wrapped in `mx-auto w-full max-w-6xl px-4`.
- Custom component tags are `display: inline` (no `:host { display: block }` anywhere): a margin
  or `space-y-*` on a component tag does nothing — wrap it in a `<div>` / `<section>`.
- Tailwind classes are sorted by `prettier-plugin-tailwindcss`: run Prettier, do not hand-order.

A redesign from scratch is in preparation. Until it lands, do not invent new tokens or new ad hoc
colours in templates; reuse the `mp*` tokens and `.mp-card` / `.mp-panel`.

## Code Quality Constraints

- Keep `strict` TypeScript clean; do not add new `any` (65 remain, mostly in services' `post<any>`
  and admin forms).
- Prefer `inject()` for new dependencies (both `inject()` and constructor injection coexist today).
- New subscriptions that can outlive their component (route params, intervals, store selects
  subscribed manually) must be torn down (`takeUntilDestroyed()` or the `async` pipe). Nothing in
  the codebase does this yet.
- Never call `bypassSecurityTrust*` on a value that is not checked against an allowlist.
- Keep user-facing strings French and code English.

## Build, Checks & Tests

There is no CI. Before calling a change done:

```bash
npm ci                     # install (the Dockerfile adds --legacy-peer-deps)
npm run build              # production build, must succeed; budget warnings are tracked below
npm audit --omit=dev       # 0 vulnerabilities at the time of writing
npm run sync:rules:check   # generated instruction files still match their source
```

`npm test` currently fails with "No tests found" because no `*.spec.ts` exists; add specs next to
the code they test (`tsconfig.spec.json` is ready).

**UI changes must be verified in a real browser** with the Playwright MCP tools (`.mcp.json`
registers `@playwright/mcp`): start `npm start` (port 4200), navigate to the affected pages, exercise
the golden path and the edge cases (empty, loading, error, signed out, mobile width, both themes).
Type-checking and building prove nothing about what renders. Playwright artefacts land in
`.playwright-mcp/`, which is git-ignored.

Docker: `Dockerfile` builds on `node:alpine` with `npm ci --legacy-peer-deps && npm run build` and
serves `dist/gameon-front/browser` with nginx (`nginx.conf`, port 80, SPA fallback, no-cache on the
service worker files and `index.html`, a MIME type for `site.webmanifest`).

## Known Gaps

Found during the December 2026 audit (version 8.0.2). Fix them deliberately, one change at a time.

- **`AdminModule` is imported eagerly** in `AppModule.imports`, so the whole admin area ships in the
  initial bundle (the lazy `admin-module` chunk is 94 bytes; initial bundle 942 kB raw, 216 kB
  transferred). Remove it from `AppModule` — the `loadChildren` route is enough.
- **`/player/:id` pulls `FifaPlayerDetailsComponent` into the root router**, which imports it from
  the lazy `FifaModule`; it works but defeats the split.
- **Refresh tokens in `localStorage`.** The `offline_access` refresh token is readable by any script
  running on the origin; an XSS would steal a long-lived session. JungleDiff moved OIDC server-side
  for this reason. There is also no Content-Security-Policy in `nginx.conf`.
- **`SafePipe` trusts the tournament's `phase2ChallongeUrl` as-is** for an `<iframe>`; restrict it to
  `https://challonge.com/`.
- **`GameOnGameService.deleteGame` returns `new Observable()`** (never emits, never completes) when
  the visitor is not an admin, so the caller's callbacks never run.
- **Error handling is `alert()`** (41 calls) and `confirm()` (8), with 62 `console.*` calls.
- **No real 404**: `**` renders the home page.
- **No tests**, so `npm test` exits with an error.
- **Node 23.6.1** in `.nvmrc` and an unpinned `node:alpine` in the Dockerfile; move both to the
  current LTS. The nginx image runs as root and has no `HEALTHCHECK`.
- **Fonts**: `Chillax` is declared with the `.ttf` file under `format("woff2")` while a real
  `Chillax-Regular.woff2` sits next to it; three families load for one UI; Google Fonts is a
  third-party request.
- **Dead weight**: the Flowbite plugin (never used), `faBitcoinSign` / `faDumbbell` in the layout,
  `heimerdinger.jpeg`, `doge.svg`, `eth.svg`, `paypal.svg`, and the `lol.svg` link kept for the
  JungleDiff shortcut. `images/screenshot.png` still shows the removed LoL sections.
- **Style budget**: `common-layout.component.css` is 3.56 kB against a 2 kB warning budget, and the
  build reports two unparsable empty selectors in the global stylesheet.
- **No link to PeekDiff** anywhere, although JungleDiff is promoted on the home and in the menu.

## Environment

| File | `gameOnApiUrl` | Keycloak |
| --- | --- | --- |
| `environment.ts` (dev) | `http://localhost:5184` | `https://auth.valentinvirot.fr`, realm `gameon`, client `gameon-front-dev` |
| `environment.prod.ts` | `https://gameon-api.valentinvirot.fr` | same server and realm, client `gameon-front` |

Both clients must allow `<origin>/assets/silent-check-sso.html` as a redirect URI.

## Git

- Branches: `features/<topic>` off `develop`, merged into `develop`, then `develop` into `main`
  through a pull request on `LeadOn/GameOn-Front`.
- Bump `package.json`'s `version` with each release and publish a matching changelog entry from the
  admin area.
