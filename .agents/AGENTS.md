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

- Angular 22.3 (`@angular/build:application`, esbuild), **NgModule-based** (not standalone)
- TypeScript ~6.0, `strict` and `noUncheckedIndexedAccess` on, `experimentalDecorators` on (TypeScript 7 is out, but Angular 22.3
  accepts `>=6.0 <6.1` only)
- Tailwind CSS v4 through `@tailwindcss/postcss`, configured in CSS only (`@theme` in
  `src/styles.css`, no `tailwind.config.js`, no plugin; Flowbite was removed in v9)
- `tailwindcss-animated` for the `animate-fade` / `animate-*` utilities
- `@ngrx/store` (two slices, see "State")
- `keycloak-angular` 22 + `keycloak-js` 26 (OIDC in the browser, `check-sso`, `offline_access`)
- `@fortawesome/angular-fontawesome` (solid icons only)
- `@angular/service-worker` (PWA, production builds only)
- `@angular/cdk` (clipboard only)
- Vitest through `@angular/build:unit-test` (jsdom); one spec so far (the route guard)
- Node 26.15.0 (LTS "Lithium"), pinned by `.nvmrc` and by the Dockerfile's `node:26.15.0-alpine`;
  keep the two in step

## Language Policy

- Source code, identifiers and code comments are written in **English**.
- Everything a user reads stays **French**: labels, inline messages, empty states, page titles.
- The locale is French app-wide: `registerLocaleData(localeFr)` and `LOCALE_ID = 'fr'` in
  `app.module.ts`, so `DatePipe`, `DecimalPipe` and friends format the French way.

## Features

Public area (`CommonLayoutComponent`: score ticker, sticky header with the main nav on desktop,
footer, tab bar with a central "declare a match" button on mobile):

- `/` and `/home` — landing page (redesigned in v9 after `docs/design/accueil-*.png`), assembled
  in `routes/home/` from small input-only components declared in `app.module.ts` (the home is
  **not** lazy). `HomeComponent` loads everything and hands each panel its data and a
  `Load` state (`loading` / `ready` / `error`, with a "Réessayer" per panel); shared helpers
  (team label, crest path, result, date) live in `shared/utils/fifa-games.ts`. Panels: `home-header` (greeting,
  date, current season), `home-last-match` (the crew's latest played game, LED score, link to the
  match sheet), `home-to-play` (signed-in player's planned games, "Déclarer le score" → match
  page; signed out, a sign-in prompt takes its place), `home-standings` (first featured
  tournament, points drawn as dots, shown only when one is featured), `home-season` (signed-in
  player's current-season V / N / D in LED digits, goals, win rate, last 20 results as dots),
  and `home-results` (the crew's next six results, one `app-game-row` each, full width). If
  `/common/home` fails, a line under the header says so with "Réessayer". Data:
  `GET /common/home`, `/fifa/fifagame/last/7`, and when signed in `/fifa/fifagame/planned/{id}`,
  `/player/{id}/stats` (current season by default; also refreshes the `globalStats` store slice)
  and `/fifa/fifagame/last/20/player/{id}`. The home no longer mentions League of Legends.
- `/fifa` (lazy `FifaModule`) — the match feed (`FifaHomeComponent`, redesigned in v9): games
  grouped by day, one `app-game-row` each (shared scoreboard line: time, context, teams, crests,
  LED score, platform, link to the match sheet); filters (count 10–50, platform, from / to dates,
  inline error when the range is reversed, "Effacer"), folded on mobile (state in `localStorage`
  `gameon-fifa-show-filters`) and always open on desktop; the crew's players in a side panel
  linking to `/player/:id`. With no platform or date it calls `/fifa/fifagame/last/{n}`, otherwise
  `/fifa/fifagame?limit&platformId&startDate&endDate`; the API keeps games up to the end date at
  00:00, so the page sends the day after the chosen end date. Each part has its own loading,
  empty and error state.
  `/fifa/details/:id` — the match sheet (`FifaGameDetailsComponent`, redesigned in v9): it follows
  the route param (the layout's ticker links from one sheet to another), shows the scoreboard
  (score stacked above the teams below `sm`, a smaller name for 3–4-player teams, "À jouer" and
  `–:–` for a planned game, a link to the tournament), then "Déclarer le score" for a signed-in
  player of a planned game (two LED inputs, confirmed on the page, no `confirm()`), the line-ups
  linking to `/player/:id`, the highlights (any signed-in player may add one; only `http(s)` links
  are rendered, with `rel="noopener noreferrer"`) and, for `gameon_admin`, edit and delete with an
  inline confirmation. States: loading, error with "Réessayer", and "Match introuvable" for a
  404 / 400 or a bad id.
  `/fifa/global-stats` (`FifaGlobalStatsComponent`, redesigned in v9): the number of games ever
  played in LED digits, then the best and the worst player of the current season
  (`/common/global/stats` + `/fifa/season/current` for the label), each with V / N / D and the rate
  that ranks them as a 20-dot bar. The API ranks by win rate and loss rate of the current season
  with no minimum of games, so the page says so; when nobody has played this season it shows
  "Pas encore de classement" (the API then returns the same player twice, at 0 %).
  `/fifa/tournaments` (`TournamentsHomeComponent`, redesigned in v9): the tournaments to come or
  running (drafts included), then the closed ones, newest first, each a ruled row with its logo
  (`/fifa/tournament/{id}/logo`), dates, winner (nickname looked up in `/player`, optional) and
  state; labels and colours of the states live in `shared/utils/tournaments.ts`.
  `/fifa/tournaments/:id` (`TournamentsDetailsComponent`, redesigned in v9): it follows the route
  param and shows the logo, name, dates and state, the winner with their club, the presentation and
  the points per result, the rules (stored HTML whose legacy colour classes are mapped onto the
  board's palette), the sign-up (signed-in players, while the tournament is a draft or planned: a
  club select, "S'inscrire" or "Changer de club", inline errors, the players refreshed in place, no
  reload), the phase 1 standings (V / N / D, goal difference and points; club name and difference
  hidden below `sm`; the signed-in player in `team1`), the Challonge bracket of phase 2 (only a
  `https://challonge.com/` URL is embedded, with an "Ouvrir sur Challonge" link), then my games to
  play, the games to play and the played games grouped by phase, as `app-game-row` lines. The rules
  and the bracket fold, their state kept in `localStorage`
  (`gameon-tournament-show-{rules,bracket}`). States: loading, error with "Réessayer" (page and
  games apart), "Tournoi introuvable" for a 404 / 400 or a bad id.
  `/fifa/create` (`FifaCreateGameComponent`, redesigned in v9, `default-roles-gameon` required):
  declare a game already played. A scoreboard row (each side's line-up and crest, two LED score
  inputs), then each side's club (optional, typed against a shared `<datalist>` of `/fifa/fifateam`
  and checked against it, crest preview) and players (toggle buttons with an LED dot, archived
  players left out, a player on one side disabled on the other, the signed-in player preselected
  in team 1), the platform (radio buttons, the last one used kept in `localStorage`
  `gameon-create-platform`) and the date (`datetime-local`, now by default, not in the future).
  Problems are listed next to the button after a first try; on success the page opens the new
  match sheet. `POST /fifa/fifagame` takes player ids as strings, club ids (`0` for none) and
  `CreatedOn` as local time without an offset.
- `/player/:id` — a player's FIFA profile (`FifaPlayerDetailsComponent`, redesigned in v9, in its
  own lazy `PlayerModule`, `routes/fifa/player/player.module.ts`). It follows the route param and
  shows the player (picture or LED initials, "Archivé", tournaments won linking to each tournament),
  the record of a season (`/player/{id}/stats?seasonId`: V / N / D in LED digits, win / draw / loss
  rates as 20-dot bars, goals, average per game) with a season select and, when the player played
  on several platforms, a platform switch; the season's most played, best and worst teams; the last
  20 games (`/fifa/fifagame/last/20/player/{id}`) as form dots and `app-game-row` lines. On the
  first load an empty season (a new one) steps back to the latest season the player played in.
  States: loading, error with "Réessayer" per part, "Joueur introuvable" for a 404 / 400 or a bad id.
- `/player/me` — the signed-in player's own page (`ProfilePageComponent`, redesigned in v9):
  identity form (nickname, full name, picture with a local preview, saved picture first then
  names), theme choice (`ThemeService`), admin shortcuts for `gameon_admin` (admin area, copy the
  current access token) and sign-out (clears the stored offline tokens first, then
  `keycloak.logout({ redirectUri: origin })`, which sends `id_token_hint` and
  `post_logout_redirect_uri`: never build the end-session URL by hand).
- `**` — any unknown address, including under `/fifa` and `/admin` (the router falls back to the
  root wildcard when a lazy area's children do not match), renders `NotFoundComponent`
  (`routes/not-found/`, declared in `AppModule`) inside the public layout: "404" in LED digits
  (`team1` / `boardInk3` / `team2`), "Page introuvable", the address asked for (without its query
  string), "Retour à l'accueil" and links to the matches, tournaments and stats. A missing record
  on a real route keeps that page's own "… introuvable" state.

Admin area (`/admin`, `AdminModule`, own `AdminLayoutComponent`, realm role `gameon_admin`). The
shell is redesigned in v9 on the same board as the public site, told apart as "la régie" (the
control booth behind the scoreboard) by details in `team2`, the admin's accent: a 2 px `team2` rule
on top of the sticky header; the compact LED logo with an "Admin" plate outlined in `team2`; a
"Prod" light (lit `team2` dot, from `environment.production`; "Local" otherwise) since the admin
writes to the live API; "Voir le site", theme toggle, the admin's username and "Déconnexion"
(which clears the stored offline tokens first). The side navigation is in mono capitals, its groups
numbered like a control panel ("01 · Pilotage", "02 · FIFA", "03 · Général", the number in
`team2`); the active section is marked by a 2 px `team2` bar (left on `lg`, below in the
scrolling row of links under `lg`), never by a fill. Above each page a breadcrumb ("Admin / FIFA /
Matchs / Modification", built by the layout from `navGroups` and the URL) replaces the pages' own
back links, and a status bar at the bottom names the API ("API de production" / "API locale", its
host) and the signed-in admin. Text selection is `team2`. The page sits in `<main id="contenu">`
(`px-4 py-6 lg:px-8 lg:py-8`; admin pages add no wrapper and no back link of their own). Focus rings
and primary buttons stay `team1`, as on the public site.

- dashboard (`AdminHomeComponent`, redesigned in v9): the counts of games, tournaments,
  highlights, players, seasons and platforms in LED digits, each opening its section, and the last
  10 games as `app-game-row` lines opening their editor (`[link]` and `action` inputs).
  `/admin/fifa` redirects to `fifa/games` (the former FIFA hub is merged into the dashboard),
- `fifa/games` (redesigned in v9): platform and date filters (the day after the end date is sent,
  as on `/fifa`), the 50 most recent matches as `app-game-row` lines opening
  `fifa/games/edit/:id`: LED score inputs, each side's club typed against a `<datalist>` (an
  emptied club keeps the current one: the API cannot remove it, `null` is sent), platform,
  tournament and phase, a "Joué" LED switch (flipping it makes the API date the game now, the page
  says so), saved with `PATCH /fifa/fifagame` without leaving the page; delete with an inline
  confirmation (it also deletes the game's highlights), then back to the list,
- `fifa/highlights` (redesigned in v9): read only, newest first, each with its match and its
  link (only `http(s)` links are rendered),
- `fifa/tournaments` (redesigned in v9): open tournaments then closed ones, newest first, each
  with its logo, dates, state and "À la une"; `fifa/tournaments/create` asks only the name, dates,
  state (draft or planned) and presentation, then opens the new tournament's page.
  `fifa/tournaments/edit/:id`: the settings form (name, dates, state, "À la une", presentation,
  phase 1 points, round trip, Challonge URL checked against `https://challonge.com/`, winner among
  the players, rules in HTML), saved with `PATCH /fifa/tournament/{id}`, which rewrites every
  field as sent: the page sends the stored `logoUrl` back, or the logo is lost (the former form
  did lose it). Beside it: the logo (JPEG / PNG / GIF / WebP, local preview, then upload), the
  players with an inline "Retirer", and phase 1: "Lancer la phase 1" (only before it, with at
  least two players and the round-trip setting saved, since the API is not idempotent and
  reads the stored setting) or "Figer les points" (the API stores 3 / 1 / 0 whatever the
  tournament's points; until then the standings are computed live with them). Delete with an
  inline confirmation: the players' sign-ups go, the games stay without a tournament.
- `general/players` (redesigned in v9): active then archived players, a search on nickname, full
  name or id, a row per player (LED initials or picture, "Sans compte" when no Keycloak id) opening
  `general/players/edit/:id`: nickname, full name, Keycloak id and an "Archivé" LED switch, saved
  with `PATCH /player`, which rewrites the Keycloak id as sent (an emptied field unlinks the
  account; the page warns before saving),
- `general/seasons` (redesigned in v9): read only, newest first, the current one (the API's
  `CURRENT_SEASON`) marked "En cours",
- `general/platforms` (redesigned in v9) and `general/platforms/edit/:id` (rename).
- Admin pages follow the public vocabulary: a `pb-6` header (h1 + one line), ruled lists, the
  profile page's form fields, a save button with its result next to it (`role="status"` /
  `role="alert"`), loading skeletons, "Réessayer" and "… introuvable" states. A checkbox is drawn
  as an LED (a `peer sr-only` input and a dot lit in `team2` or `team1`), never as a native box.

## Directory Layout

```
src/
  index.html            theme bootstrap script, Google Fonts, favicons, PWA manifest
  styles.css            Tailwind entry, @theme v9 tokens, their light overrides, form-control base
  environments/         environment.ts (dev) / environment.prod.ts (swapped by fileReplacements)
  app/
    app.module.ts       root module: Keycloak, bearer interceptor, NgRx, locale, service worker
    app-routing.module.ts
    core/
      guards/auth.guard.ts                 canActivateAuthRole (keycloak-angular createAuthGuard)
      keycloak/                            offline-token persistence (localStorage)
      pipes/safe.pipe.ts                   trusts an iframe URL only under https://challonge.com/
      store/{actions,reducers}/            player + globalStats slices
    routes/
      home/ (+ components/)                landing page, eager
      fifa/ (create/, details/, global-stats/, tournaments/)   lazy FifaModule
      fifa/player/                         lazy PlayerModule (/player/:id)
      profile/                             /player/me
      not-found/                           404 page for the root `**` route
    admin/                                 lazy, own layout, own services and DTOs (admin/shared/)
    shared/
      layouts/common-layout.component.*    public shell (ticker, header, footer, mobile tab bar; Tailwind only)
      components/                          game-row, theme-toggle
      services/common/                     common (home + global stats), highlight,
                                           platform, player, theme
      services/fifa/                       fifateam, game, season, tournament
      utils/fifa-games.ts                  game helpers: team label, crest, result, context, date
      utils/tournaments.ts                 tournament states: enum, French label, colour class
      classes/common/, classes/fifa/       plain DTO classes mirroring API payloads
      modules/shared.module.ts             declares + exports shared components, pipes, forms, router
public/
  assets/favicon/       favicons (SVG + PNG), maskable PWA icon, site.webmanifest
  assets/img/brand/     logo v9 (LED shield) as SVG sources, dark and light
  assets/img/           fifa/teams/ (≈870 club crests, 12 MB, `{fifaTeamId}.png`)
  assets/silent-check-sso.html
  favicon.ico           16 / 32 / 48 px, served at the root where browsers look for it
  riot.txt              Riot developer verification file, kept on purpose
tools/brand/            generate_logo.py: draws every logo SVG and icon from one dot grid
docs/design/            approved v9 mockups (home desktop and mobile, system sheet, logo sheet)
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

- `fifa`, `admin` and `player/:id` are lazy (`loadChildren`). The player page sits outside `/fifa`,
  so it has its own `PlayerModule`: the root route carries `:id` (a bare `/player` falls to the
  404 without loading the chunk: the router does not fall back to the root `**` once a lazy
  module's routes fail to match) and the module's empty-path routes inherit it. `/player/me` is a
  child of the root `''` route and is matched first. Never import a lazy module in `AppModule`, which
  would ship it in the initial bundle and merge its `forChild` routes into the root router (the
  admin area did until v9: initial bundle 940 → 819 kB raw, admin chunk 123 kB). Each lazy routing module wraps its children in a
  layout component (`CommonLayoutComponent` for FIFA, `AdminLayoutComponent` for admin).
- Role gating: `canActivate: [canActivateAuthRole]` with `data: { role: '<realm role>' }`.
  `default-roles-gameon` means "any signed-in player", `gameon_admin` means admin. A route without
  `data.role` is refused outright by the guard. A refused visitor is sent to `/` (not to sign-in).
  The guard compares whole role names (`grantedRoles.realmRoles.includes(role)`); its spec
  (`auth.guard.spec.ts`) keeps a role that merely contains the name from passing.
- `RouterModule.forRoot` sets `scrollPositionRestoration: 'enabled'`: a new page opens at the top,
  back / forward restore the position.
- Both layouts open with a skip link to `<main id="contenu" tabindex="-1">`. It moves the focus
  with a click handler: with `<base href="/">`, a bare `href="#…"` resolves to `/#…` and reloads
  the app on the home page, so never rely on a plain fragment link.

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
  no error interceptor and no notification service: every page reports errors inline (a French
  message in a `role="status"` / `role="alert"` element next to the action, plus
  `console.error`) and asks for confirmation on the page (a second button, never `confirm()`).
  No `alert()`, `confirm()` or modal is left; do not add one. Never leave an error unhandled.
- Images served by the API are built in templates from `environment.gameOnApiUrl`
  (`/player/{id}/pp` for profile pictures, tournament logos); components expose it as `apiUrl`.
- API reference: `https://gameon-api.valentinvirot.fr/swagger`, source in the `GameOn-API`
  repository. The API still carries the LoL and Valorant domains for JungleDiff / PeekDiff; this
  front only uses `/common`, `/player`, `/platform`, `/highlight`, `/fifa/*` and
  `/admin/dashboard`. The release notes (`/changelog`) are being decommissioned: the page, the
  home's "Nouveautés" panel and the admin editor were removed; do not bring them back.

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

- `src/styles.css` declares only the v9 tokens below and their light values: the legacy colour
  names (`bgDark`, `customRed`…), the `mp*` family, `.mp-card` / `.mp-panel` and the `.skeleton-*`
  classes were removed in v9. Tournament rules stored as HTML may still carry `text-customGreen`,
  `text-customRed` or `text-customYellow`; the tournament page maps those class names onto the
  board palette with arbitrary variants, so no token is needed for them.
- **Dark is the default theme.** `index.html` reads `gameon-theme` from `localStorage` before first
  paint; `ThemeService` toggles the `.dark` class on `<html>`. Custom variants `dark:` and `light:`
  both exist (`@custom-variant` in `styles.css`).
- Fonts: three Google Fonts families, Archivo (the default family, also `font-ui`), JetBrains Mono
  (`font-mono`) and Doto (`font-led`, the dot-matrix face for scores). Do not add another family.
- Page content is wrapped in `mx-auto w-full max-w-6xl px-4`. The layout itself has no horizontal
  padding around `<router-outlet>`; its own bars use `max-w-[1360px] px-4 lg:px-8`.
- `html` and `body` use `overflow-x: clip`, never `hidden`: `hidden` turns `<body>` into a scroll
  container and the layout's sticky header stops sticking.
- Custom component tags are `display: inline` (no `:host { display: block }` anywhere): a margin
  or `space-y-*` on a component tag does nothing — wrap it in a `<div>` / `<section>`.
- Tailwind classes are sorted by `prettier-plugin-tailwindcss`, which reads the tokens from
  `src/styles.css` (`tailwindStylesheet` in `.prettierrc`): run Prettier, do not hand-order.
- Form controls: a `@layer base` block in `styles.css` removes native field chrome
  (`appearance: none` on text-like inputs, textareas and selects) and draws a select's chevron in
  `boardInk2`; a select therefore takes `pl-3 pr-9` so its text never runs under the chevron.
  This block is the only rule outside `@theme`; do not grow it into component classes.

The redesign is applied **step by step**: the public layout, the home, the match feed (`/fifa`),
the match sheet (`/fifa/details/:id`), the profile page (`/player/me`), the player page
(`/player/:id`), the global stats (`/fifa/global-stats`), the tournaments list
(`/fifa/tournaments`), the tournament page (`/fifa/tournaments/:id`) and the match declaration
(`/fifa/create`) are done: every public page is redesigned; the admin area is too. A list of games uses the
shared `app-game-row` (`shared/components/game-row/`) inside a `<ul class="divide-boardLine divide-y">`. New or
redesigned UI uses the v9 `board*` / `team*` tokens below, **Tailwind utilities only** (no
component stylesheet, no new `@layer components` class); do not invent other tokens or ad hoc
colours.

**A page is one board, not a stack of cards.** Sections are never boxed: no
`bg-boardPanel border rounded-md` panel, no card inside a card, no decorative "live" dot, no
frosted (`backdrop-blur`) bar. Sections sit on the page background and are split by 1 px
`boardLine` rules: a full-width row takes `border-y` / `border-b`, side-by-side modules sit in a
grid with `divide-boardLine divide-y lg:divide-x lg:divide-y-0` and `py-6 lg:pr-6` / `lg:pl-6`
(see `routes/home/home.component.html`). A section heading is in
`font-mono text-sm font-bold uppercase tracking-wider`; above a list, a table or a form it is a
row ruled below (`border-b pb-3`), a small module (the home's "À jouer", "Ma saison")
goes without. Content starts at the page's left edge (no inner `px-5`). Items of a list are split by `divide-y`, never boxed one
by one; a clickable row overhangs by its hover padding (`-mx-2 px-2 hover:bg-boardPanel`) so its
text stays aligned. Secondary navigation ("Tous les matchs", "Feuille de match") is an
underlined mono link, not an outlined button; outlines are for real buttons. `boardPanel` is
only a hover fill; `boardDot` fills skeletons and the avatar tile.

Redesigned pages reuse the profile page's form vocabulary (`routes/profile/profile.component.html`): field label in mono
capitals `text-boardInk2`, input `bg-board border-boardLine h-11 rounded border` turning
`team1` on focus and `team2` when `aria-invalid`; primary action `bg-team1 text-onTeam1`,
secondary outlined `border-boardLine`, destructive outlined `border-team2 text-team2`; loading
skeletons in `bg-boardDot animate-pulse`; a missing profile picture shows the nickname's first
three letters in `font-led text-team1`. Every control is at least 44 px high (`min-h-11`).
Scores follow the home (`routes/home/components/`): `font-led font-black`, team 1 name in
`text-team1` on the left and team 2 in `text-team2` on the right, the losing side's digit dimmed
to `text-boardInk3`, an unplayed game shown as `–:–`; results as dots: filled `boardInk` = win,
`boardInk3` ring = draw, filled `team2` = loss, always with a text alternative.

v9 tokens (`@theme` in `styles.css`, light values in `:root:not(.dark)`): `board` (page),
`boardPanel`, `boardLine` (1 px hairlines), `boardDot` (an unlit LED), `boardInk`, `boardInk2`,
`boardInk3` (text, ≥ 5.4:1 on both themes), `team1` (blue, left team / primary action), `team2`
(pink, right team / defeat), `onTeam1` (text on a `team1` fill). Labels and navigation are
`font-mono uppercase tracking-wider`, radius stays at `rounded` / `rounded-md`, no shadows or
gradients.

### Brand (v9, approved)

The redesign's direction is the **stadium LED scoreboard** ("Tableau d'affichage"): dark panels,
everything drawn in dots, team 1 blue `#6A93FF` on the left, team 2 pink `#FF6B9A` on the right.
The logo already follows it:

- The mark is an 11-dot-wide **LED shield**, the old logo's tricolour écusson redrawn: blue band,
  white `!` in the centre column (its dot is the shield's tip), pink band, and three plus-shaped
  stars above it. The **compact** variant drops the stars (site header, favicon: the stars are
  unreadable under 32 px). The wordmark `GAMEON!` is set in 5 × 7 dot glyphs on the same pitch.
- Sources: `public/assets/img/brand/gameon-{logo,logo-compact,mark,shield,wordmark}-{dark,light}.svg`.
  Unlit dots are drawn (`#202026` dark, `#E2E2E6` light) — they are part of the logo.
- Icons in `public/assets/favicon/` were rendered from those shapes: `favicon.svg` (preferred by
  browsers) and the 16 / 32 PNGs show the compact shield on a dark rounded tile; app icons show the
  full mark on the dark panel `#0A0A0B` (`maskable-512x512.png` keeps it inside the 80 % safe zone).
  Never edit a brand SVG or icon by hand: change `tools/brand/generate_logo.py` (grid, palettes,
  glyphs) and run `python3 tools/brand/generate_logo.py --png` from the repo root (the PNG step
  needs macOS, Google Chrome and `sips`; without `--png` it only rewrites the SVGs).
- The approved mockups are archived in `docs/design/` (`accueil-desktop.png`,
  `accueil-mobile.png`, `systeme.png`, `logo.png`). They are the reference for every page still to
  redesign; the data shown in them is fictional, and the three-letter player codes (LDO, ZEK…)
  would need a new player field the API does not have yet.
- The public layout shows `gameon-logo-compact-{dark,light}.svg` (one per theme, toggled with
  `dark:block` / `dark:hidden`), and so does the admin layout. The old `gameon-logo.webp` is gone.

## Code Quality Constraints

- Keep `strict` TypeScript clean; do not add new `any` (23 remain, all in services' `post<any>` /
  `delete<any>` return types).
- Prefer `inject()` for new dependencies (both `inject()` and constructor injection coexist today).
- New subscriptions that can outlive their component (route params, intervals, store selects
  subscribed manually) must be torn down (`takeUntilDestroyed()` or the `async` pipe), as the
  redesigned components do; only `AppComponent`, which lives as long as the app, skips it.
- `noUncheckedIndexedAccess` is on: an indexed read (`list[0]`, `record[key]`) may be `undefined`;
  handle it (`?? fallback`, a guard) rather than asserting it away with `!`.
- Never call `bypassSecurityTrust*` on a value that is not checked against an allowlist. An
  embedded third-party page (the Challonge bracket) also carries a `sandbox` (scripts, its own
  origin, popups) and a `referrerpolicy`.
- Keep user-facing strings French and code English.

## Build, Checks & Tests

There is no CI. Before calling a change done:

```bash
npm ci                     # install (no peer conflict left: no --legacy-peer-deps)
npm run build              # production build, must succeed; budget warnings are tracked below
npm audit --omit=dev       # 0 vulnerabilities at the time of writing
npm test -- --watch=false  # Vitest specs
npx prettier --check "src/**/*.{ts,html,css}"
npm run sync:rules:check   # generated instruction files still match their source
```

Add specs next to the code they test (`*.spec.ts`, Vitest globals, `TestBed` for injection
contexts); there is one so far, `core/guards/auth.guard.spec.ts`.

Line endings: `.gitattributes` checks every text file out with LF, whatever `core.autocrlf`
says. Without it a Windows checkout got CRLF files, Prettier flagged every file and
`sync:rules:check` (a byte comparison) always failed. Keep it.

**UI changes must be verified in a real browser** with the Playwright MCP tools (`.mcp.json`
registers `@playwright/mcp`): start `npm start` (port 4200), navigate to the affected pages, exercise
the golden path and the edge cases (empty, loading, error, signed out, mobile width, both themes).
Type-checking and building prove nothing about what renders. Playwright artefacts land in
`.playwright-mcp/`, which is git-ignored.

Docker: `Dockerfile` builds on `node:26.15.0-alpine` with `npm ci && npm run build` and
serves `dist/gameon-front/browser` with nginx (`nginx.conf`, port 80, SPA fallback, no-cache on the
service worker files and `index.html`, a MIME type for `site.webmanifest`).

## Known Gaps

Found during the December 2026 audit (version 8.0.2); what is left after version 9.0.0. Fix them
deliberately, one change at a time.

- **Refresh tokens in `localStorage`.** The `offline_access` refresh token is readable by any script
  running on the origin; an XSS would steal a long-lived session. JungleDiff moved OIDC server-side
  for this reason. There is also no Content-Security-Policy in `nginx.conf`.
- **Few tests**: only the route guard has a spec; the utils (`fifa-games.ts`, `tournaments.ts`),
  the token persistence and the admin breadcrumb are the next candidates.
- **nginx image** (`nginx:1.30-alpine`, the stable line) runs as root and has no `HEALTHCHECK`.
- **Fonts**: Archivo, JetBrains Mono and Doto come from Google Fonts, a third-party request;
  self-host them along with the Content-Security-Policy work.

## Environment

| File                   | `gameOnApiUrl`                        | Keycloak                                                                   |
| ---------------------- | ------------------------------------- | -------------------------------------------------------------------------- |
| `environment.ts` (dev) | `http://localhost:5184`               | `https://auth.valentinvirot.fr`, realm `gameon`, client `gameon-front-dev` |
| `environment.prod.ts`  | `https://gameon-api.valentinvirot.fr` | same server and realm, client `gameon-front`                               |

Both clients must allow `<origin>/assets/silent-check-sso.html` as a redirect URI.

## Git

- Branches: `features/<topic>` off `develop`, merged into `develop`, then `develop` into `main`
  through a pull request on `LeadOn/GameOn-Front`.
- Bump `package.json`'s `version` with each release.
- **Redesign workflow (`features/modernizing`)**: one area per step (the layout, then one page at a
  time). A step is done when it is verified in the browser, the instructions are updated and
  regenerated (`npm run sync:rules`), the README follows if needed, and it is **committed** on its
  own. Never bundle two areas in one commit.
