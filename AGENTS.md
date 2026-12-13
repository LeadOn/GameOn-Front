# GameOn! — instructions for agents and contributors

GameOn! is a French site where a closed group of colleagues and friends ("the crew") declare their
FIFA / EA FC matches, run in-house tournaments and follow their season records. It is an Angular
front for the [GameOn API](https://github.com/LeadOn/GameOn-API) (Swagger:
`https://gameon-api.valentinvirot.fr/swagger`) and signs players in with Keycloak. Production:
`https://gameon.valentinvirot.fr`.

League of Legends and Valorant moved out in 8.0.0 to their own sites, **JungleDiff**
(`https://junglediff.fr`) and **PeekDiff** (`https://val.junglediff.fr`). Never bring LoL or Valorant
code back here: link out to them. The API still serves those domains; this front only calls
`/common`, `/player`, `/platform`, `/highlight`, `/fifa/*` and `/admin/dashboard`. The API has
no changelog any more (no `/changelog` route, no `latestChangelog` in `/common/home`): the player
changelog lives in this repository and ships in the bundle (see [Player changelog](#player-changelog)).

This file is the only instruction file. `CLAUDE.md` just imports it; edit this one.

## Commands

```bash
npm ci                             # install from the lockfile (Node version in .nvmrc)
npm start                          # dev server on http://localhost:4200, API expected on :5184
npm run build                      # production build into dist/gameon-front
npm test -- --watch=false          # Vitest specs (jsdom)
npx prettier --check "src/**/*.{ts,html,css}"   # or --write; also sorts Tailwind classes
npm audit --omit=dev               # 0 vulnerabilities expected
npm run changelog:check            # validate the .changes/ fragments (-- --base main: and require one)
```

There is no CI and no linter yet: run the build, the tests, Prettier and `changelog:check` before
calling a change done.

## Stack

- Angular 22.3, **NgModule-based** (`standalone: false` everywhere), `@angular/build` (esbuild),
  zone.js. TypeScript ~6.0 with `strict`, `noUncheckedIndexedAccess` and `strictTemplates`
  (Angular 22.3 accepts TypeScript `>=6.0 <6.1` only: no TypeScript 7 yet).
- Tailwind CSS v4 via `@tailwindcss/postcss`, configured in CSS only (`src/styles.css`, no
  `tailwind.config.js`), plus `tailwindcss-animated`.
- `keycloak-angular` 22 + `keycloak-js` 26; `@ngrx/store` (two slices); Font Awesome solid icons;
  `@angular/service-worker` (production only); `@angular/cdk` for the clipboard.
- Vitest through `@angular/build:unit-test`. Node 26.15.0, pinned in `.nvmrc` and in the
  Dockerfile (`node:26.15.0-alpine`): keep them in step.

## Layout

```
src/
  index.html, styles.css        theme bootstrap script, fonts, PWA links; Tailwind tokens
  environments/                 environment.ts (dev), environment.prod.ts (swapped at build)
  app/
    app.module.ts               Keycloak, bearer interceptor, NgRx, French locale, service worker
    app-routing.module.ts
    core/                       guards/ (role guard + spec), keycloak/ (offline tokens),
                                pipes/safe.pipe.ts, store/ (player + globalStats),
                                changelog/ (bundled releases, last version seen)
    routes/
      home/ (+ components/)     landing page, eager, declared in AppModule
      fifa/                     lazy FifaModule: feed, details/:id, create, global-stats,
                                tournaments(/:id)
      fifa/player/              lazy PlayerModule for /player/:id
      profile/                  /player/me
      not-found/                404 for the root `**` route
      changelog/ (+ components/) /changelog page, release block, "Quoi de neuf" dialog
    admin/                      lazy AdminModule, own layout, services and DTOs (admin/shared/)
    shared/
      layouts/                  CommonLayoutComponent (ticker, header, footer, mobile tab bar)
      components/               game-row, theme-toggle (SharedModule)
      services/{common,fifa}/   GameOn<Domain>Service, one per API controller
      utils/                    fifa-games.ts (labels, crests, results, dates), tournaments.ts,
                                changelog.ts (+ spec: semver, releases to show, Markdown),
                                api-errors.ts (+ spec: 400 reason, 413, picture limit)
      classes/{common,fifa}/    DTO classes mirroring the API
public/assets/                  favicons + manifest, brand SVGs, fifa/teams/{id}.png (~870 crests)
tools/brand/generate_logo.py    draws every logo SVG and icon
tools/changelog/changelog.mjs   check / release / notes of the player changelog (no dependency)
.changes/                       one Markdown fragment per player-visible change (README.md: format)
changelog.json, CHANGELOG.md    released player changelog (written by changelog:release only)
docs/design/                    approved v9 mockups (reference for any new screen)
```

## Language

Code, identifiers and comments in **English**. Everything a user reads in **French** (labels,
messages, empty states, titles). The locale is French app-wide (`LOCALE_ID = 'fr'`), so the date
and number pipes format the French way.

## Angular conventions

- Declare a new component in its area's module (`AppModule` for the home, `FifaModule`,
  `PlayerModule`, `AdminModule`, or `SharedModule` when reused). No standalone component until the
  whole codebase migrates.
- Components use `ChangeDetectionStrategy.Eager` (Angular 22's name for the old default). A new one
  may use `OnPush` only if all its state is signals or async-piped.
- Built-in control flow only (`@if`, `@for` with `track`), never `*ngIf` / `*ngFor`.
- `inject()` for new dependencies. Subscriptions that can outlive their component are torn down
  with `takeUntilDestroyed()` or the `async` pipe; only `AppComponent` (app-lifetime) skips it.
- With `noUncheckedIndexedAccess`, an indexed read may be `undefined`: handle it (`?? fallback`, a
  guard), do not silence it with `!`. No new `any` (23 remain, in services' return types).
- Page data is component state loaded in `ngOnInit`, with a `Load` state
  (`'loading' | 'ready' | 'error'`) per part and a "Réessayer" button on error; a 404 / 400 or an
  invalid id gives the page's "… introuvable" state. Pages that follow a route param
  (`paramMap`) reload when it changes and cancel the previous request.
- Specs sit next to the code (`*.spec.ts`, Vitest globals, `TestBed.runInInjectionContext` for
  functions that call `inject()`).

## Routing

- `fifa`, `admin` and `player/:id` are lazy. Never import a lazy module in `AppModule`: it would
  land in the initial bundle and merge its routes into the root router. Each lazy routing module
  wraps its pages in a layout (`CommonLayoutComponent` or `AdminLayoutComponent`).
- The root route carries `player/:id` and `PlayerModule`'s empty paths inherit it, so a bare
  `/player` reaches the 404 without loading the chunk. `/player/me` is a child of the root `''`
  route and matches first.
- Any unknown address, under `/fifa` and `/admin` too, falls back to the root `**` route and renders
  `NotFoundComponent` inside the public layout.
- Role gating: `canActivate: [canActivateAuthRole]` plus `data: { role }`, `default-roles-gameon`
  for any signed-in player, `gameon_admin` for the admin. A route without `data.role` is refused; a
  refused visitor goes to `/`. The guard compares whole role names (its spec checks it).
- `scrollPositionRestoration: 'enabled'`: a new page opens at the top.
- `<base href="/">` makes a bare `href="#x"` point to `/#x` and reload the app on the home page.
  The layouts' skip link therefore focuses `<main id="contenu" tabindex="-1">` from a click
  handler; never rely on a plain fragment link.

## Auth

- `provideKeycloak` in `app.module.ts`: `check-sso` through `assets/silent-check-sso.html`,
  `checkLoginIframe: false`, `scope: 'offline_access'`, auto-refresh with a 30 min inactivity
  timeout. `KeycloakOfflinePersistenceService` (injected eagerly by `AppComponent`) keeps the
  tokens in `localStorage` (`gameon-offline-tokens`) and `readStoredKeycloakTokens()` hands them
  back at boot, so a closed tab stays signed in.
- The bearer token is attached only to URLs matching `devCondition` (`http://localhost:5184`) and
  `prodCondition` (`https://gameon-api.valentinvirot.fr`) in `app.module.ts`. **A new API URL or
  environment needs a new condition**, or its requests go out unauthenticated.
- Sign-out: `clearStoredKeycloakTokens()`, then `keycloak.logout({ redirectUri: origin })`, which
  sends `id_token_hint` and `post_logout_redirect_uri`. Never build Keycloak URLs by hand.
- Both Keycloak clients must allow `<origin>/assets/silent-check-sso.html` as a redirect URI.
- `AppComponent` loads the signed-in player (`/player/me`) and their stats into the store.

| File                  | `gameOnApiUrl`                        | Keycloak (`https://auth.valentinvirot.fr`, realm `gameon`) |
| --------------------- | ------------------------------------- | ---------------------------------------------------------- |
| `environment.ts`      | `http://localhost:5184`               | client `gameon-front-dev`                                  |
| `environment.prod.ts` | `https://gameon-api.valentinvirot.fr` | client `gameon-front`                                      |

## API access

- Services are `providedIn: 'root'`, named `GameOn<Domain>Service`, and call
  `environment.gameOnApiUrl + '/path'` with `HttpClient`. Admin calls live in
  `admin/shared/services/gameon-admin.service.ts`.
- No shared API client, error interceptor or notification service: each page reports errors
  inline (a French message in a `role="status"` / `role="alert"` element next to the action, plus
  `console.error`) and confirms destructive actions on the page with a second button. No
  `alert()`, `confirm()` or modal, ever (the "Quoi de neuf" dialog is the one exception). Never
  leave an error unhandled.
- DTO classes (`shared/classes`, `admin/shared/classes`) mirror the API JSON field for field
  (camelCase). `get<T>()` only casts: check a payload against the `GameOn-API` source before
  editing a class.
- API images are built in templates from `environment.gameOnApiUrl` (components expose `apiUrl`):
  `/player/{id}/pp` (profile picture, `default.webp` means none), `/fifa/tournament/{id}/logo`.
  Club crests are local: `assets/img/fifa/teams/{fifaTeamId}.png`.

### API behaviours to know

- **Date ranges** (`/fifa/fifagame?startDate&endDate`): the API keeps games up to the end date at
  00:00, so the pages send the day after the chosen end date.
- **`POST /fifa/fifagame`**: player ids as strings, club ids (`0` for none), `CreatedOn` in local
  time without an offset.
- **`PATCH /fifa/fifagame`**: a club cannot be removed (send `null` to keep the current one);
  flipping "played" makes the API date the game now. Deleting a game deletes its highlights.
- **`PATCH /fifa/tournament/{id}`** rewrites every field as sent: send the stored `logoUrl` back or
  the logo is lost.
- **`POST /fifa/tournament/{id}/phase1`** is not idempotent and reads the _stored_ round-trip
  setting: offer it only before phase 1, with at least two players, once the setting is saved.
  **`…/phase1/score`** stores 3 / 1 / 0 whatever the tournament's points (until then standings are
  computed live with the tournament's points). Deleting a tournament drops its sign-ups and keeps
  its games, without a tournament.
- **`PATCH /player`** rewrites the Keycloak id as sent: an empty one unlinks the account (the page
  warns first).
- **Player identity**: the API writes `keycloakId` for admin tokens only (`null` for a player who
  never signed in) and `fullName` for signed-in users only; otherwise the fields are _absent_. The
  admin player page refuses to save a player read without `keycloakId` (`hasKeycloakId()`), which
  would unlink the account. Never assume `fullName` is there.
- **Refused inputs**: a text too long or empty answers 400 with the reason as a plain (English)
  string (nickname 50 characters, full name 100). `badRequestReason()` (`shared/utils/api-errors.ts`)
  translates its two shapes (too long, required) into French and forms show it after their own
  sentence; any other sentence is never shown, the form keeps its generic message. Pictures (profile, tournament logo) over
  5 MB answer 413: pickers refuse them before sending (`PICTURE_MAX_BYTES`).
- **Global stats** rank the current season by win and loss rate with no minimum of games; when
  nobody has played, the API returns the same player twice at 0 % (shown as "Pas encore de
  classement").
- `/player/{id}/stats` defaults to the current season (`?seasonId=` for another one).

### Untrusted content

- Never call `bypassSecurityTrust*` on a value not checked against an allowlist. `SafePipe` trusts
  only `https://challonge.com/` URLs; the bracket iframe also has a `sandbox` (scripts, its own
  origin, popups) and a `referrerpolicy`.
- User links (highlights) are rendered only if they are `http(s)`, with
  `rel="noopener noreferrer"`.
- Tournament rules are stored HTML bound with `[innerHTML]` (Angular sanitizes it). Their legacy
  `text-customGreen` / `text-customRed` / `text-customYellow` classes are mapped onto the palette
  with arbitrary variants on the page: no token for them.

## State

Two NgRx slices in `app.module.ts`: `player` (the signed-in `Player`, `id` 0 until loaded) and
`globalStats` (their first `PlatformStatsDto`). Do not add slices for page data.

## Design system: "Tableau d'affichage"

The site is a stadium LED scoreboard: dark board, everything drawn in dots, team 1 blue on the
left, team 2 pink on the right. The approved mockups in `docs/design/` are the reference (their
data, like three-letter player codes, is fictional).

**Tokens** (`@theme` in `src/styles.css`, light values in `:root:not(.dark)`): `board` (page),
`boardPanel` (hover fill only), `boardLine` (1 px rules), `boardDot` (unlit LED: skeletons, avatar
tile), `boardInk` / `boardInk2` / `boardInk3` (text, ≥ 5.4:1 on both themes), `team1` (blue: left
team, primary action, focus), `team2` (pink: right team, defeat, invalid), `onTeam1` (text on
`team1`). Use Tailwind utilities with these tokens only: no other colour, no component stylesheet,
no `@layer components` class, no shadow or gradient, radius `rounded` / `rounded-md`.

**Fonts**: Archivo (default, `font-ui`), JetBrains Mono (`font-mono`), Doto (`font-led`, scores and
LED digits). No other family.

**Themes**: dark by default. `index.html` applies `gameon-theme` from `localStorage` before first
paint; `ThemeService` toggles `.dark` on `<html>`. Both `dark:` and `light:` variants exist.

**One board, not cards.** Sections are never boxed (no bordered panel, no card in a card, no
frosted bar, no decorative "live" dot). They sit on the page background, split by 1 px `boardLine`
rules: `border-y` / `border-b` for full-width rows; side-by-side modules in a grid with
`divide-boardLine divide-y lg:divide-x lg:divide-y-0` and `py-6 lg:pr-6` / `lg:pl-6` (see
`routes/home/home.component.html`). Content starts at the page's left edge.

- Section heading: `font-mono text-sm font-bold uppercase tracking-wider`, ruled below
  (`border-b pb-3`) above a list, table or form; small modules go without the rule.
- Lists: items split by `divide-y`, never boxed one by one. A clickable row overhangs by its hover
  padding (`-mx-2 px-2 hover:bg-boardPanel`). A list of games is `app-game-row` items in
  `<ul class="divide-boardLine divide-y">`.
- Secondary navigation is an underlined mono link; outlines are for real buttons.
- Labels and navigation: `font-mono uppercase tracking-wider`.
- Forms (vocabulary of `routes/profile/profile.component.html`): mono capital label in
  `text-boardInk2`; input `bg-board border-boardLine h-11 rounded border`, `team1` on focus,
  `team2` when `aria-invalid`; a select takes `pl-3 pr-9` (the base layer draws its chevron).
  Checkboxes and radios are `peer sr-only` inputs drawn as an LED dot, never native boxes.
  Primary button `bg-team1 text-onTeam1`, secondary outlined `border-boardLine`, destructive
  outlined `border-team2 text-team2`. The result of an action sits next to its button.
  Every control is at least 44 px high (`min-h-11`).
- Scores: `font-led font-black`, team 1 name in `text-team1` on the left, team 2 in `text-team2`
  on the right, the losing digit dimmed to `text-boardInk3`, an unplayed game shown as `–:–`.
- Results as dots, always with a text alternative: filled `boardInk` = win, `boardInk3` ring =
  draw, filled `team2` = loss. Rates as 20-dot bars.
- Loading skeletons in `bg-boardDot animate-pulse`. A missing profile picture shows the nickname's
  first three letters in `font-led text-team1`.
- Page content: `mx-auto w-full max-w-6xl px-4`; the layouts' own bars use
  `max-w-[1360px] px-4 lg:px-8`.
- **Admin area ("la régie")**: same board, told apart by `team2` details (a 2 px rule on top of the
  header, the "Admin" plate, numbered nav groups, a 2 px bar on the active section, `team2` text
  selection, a "Prod" / "Local" light and a status bar naming the API). Focus rings and primary
  buttons stay `team1`. The layout builds the breadcrumb from `navGroups` and the URL: admin pages
  add no wrapper and no back link.

**CSS gotchas**

- `html` and `body` use `overflow-x: clip`, never `hidden` (which breaks the sticky header).
- Component tags are `display: inline` (no `:host` styles): a margin on a component tag does
  nothing; wrap it in a `<div>`.
- The `@layer base` block in `styles.css` (form control reset) is the only rule outside `@theme`;
  do not grow it.
- Run Prettier: `prettier-plugin-tailwindcss` sorts classes using the tokens of `styles.css`.

**Brand**: the logo is an 11-dot-wide LED shield (blue band, white `!`, pink band, three stars;
the compact variant drops the stars) and a `GAMEON!` dot wordmark, in
`public/assets/img/brand/gameon-{logo,logo-compact,mark,shield,wordmark}-{dark,light}.svg`, unlit
dots included. Layouts show the compact logo, one file per theme. Never edit a brand SVG or icon by
hand: change `tools/brand/generate_logo.py` and run `python3 tools/brand/generate_logo.py --png`
(the PNG step needs macOS, Chrome and `sips`; without `--png` only the SVGs are rewritten).

## Pages

| Route                       | Component (module)                    | Notes                                                                                                     |
| --------------------------- | ------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `/`, `/home`                | `HomeComponent` (App)                 | Input-only panels in `routes/home/components/`; signed-in panels: to play, my season                      |
| `/fifa`                     | `FifaHomeComponent` (Fifa)            | Feed grouped by day, filters (folded on mobile, `gameon-fifa-show-filters`), players side panel           |
| `/fifa/details/:id`         | `FifaGameDetailsComponent` (Fifa)     | Score declaration by a player of the game, highlights, admin edit / delete                                |
| `/fifa/create`              | `FifaCreateGameComponent` (Fifa)      | Signed in; declares a played game, last platform in `gameon-create-platform`                              |
| `/fifa/global-stats`        | `FifaGlobalStatsComponent` (Fifa)     | Games ever played, best and worst player of the season                                                    |
| `/fifa/tournaments`, `/:id` | `TournamentsHome/DetailsComponent`    | Sign-up with a club, standings, Challonge bracket, games by phase; folds in `gameon-tournament-show-*`    |
| `/player/:id`               | `FifaPlayerDetailsComponent` (Player) | Season record, season and platform switches, last 20 games; an empty season steps back                    |
| `/player/me`                | `ProfilePageComponent` (App)          | Identity and picture, theme, admin shortcuts, sign-out                                                    |
| `/changelog`                | `ChangelogPageComponent` (App)        | Every deployed release, newest first; linked from the footer ("Nouveautés", lit until seen)               |
| `/admin/**`                 | `Admin*Component` (Admin)             | Dashboard, games, highlights, tournaments (settings, logo, players, phase 1), players, seasons, platforms |
| `**`                        | `NotFoundComponent` (App)             | "404" in LED digits, the address asked for, links back                                                    |

## Player changelog

What changes **for the players**, written as the work lands and shipped with the front: no API, no
database. `changelog.json` is imported statically (`core/changelog/changelog.service.ts`), never
served from `public/`, so a cached file can never announce a version that is not deployed. The
current version is `package.json`'s, imported by name (`import { version }`) so the rest of the file
stays out of the bundle.

- **Every pull request a player can notice adds a fragment** in `.changes/` (format in
  `.changes/README.md`: `kind` feature / improvement / fix, optional `scope` slug, one to three
  sentences, 1,000 characters at most). Several fragments are fine; none when nothing changes for
  the players (tick "aucun impact joueur" in the pull request).
- **Fragments are written for ordinary players, never for developers.** French, "vous" like the
  rest of the site, saying what the player sees or can now do, and a fix told as the problem the
  player had. No technical term (component, API, refacto, dependency, cache, file or library name),
  no code, no route. A purely technical change (refactoring, dependencies, tests, unnoticeable
  speed-up) gets no fragment. The `scope` is a section of the site as a player names it
  (`accueil`, `matchs`, `tournois`, `stats`, `profil`), or none for the whole site.
  `changelog:check` refuses code and the most common technical terms; proofread anyway.
- **A change made in the API that players notice is written here**, in the front that shows it: the
  API has no changelog.
- `npm run changelog:check` validates the fragments; `-- --base main` also requires the branch to add
  one (`--allow-empty` for a branch with no player impact).
- Never edit `changelog.json` or `CHANGELOG.md` by hand: `changelog:release` writes them.
- "Quoi de neuf" (`WhatsNewDialogComponent`, in `AppComponent`): on load, reads
  `localStorage['gameon.changelog.lastSeenVersion']`. Absent: the latest release alone; older than the
  current version: the releases after it, up to the current one, 5 at most, newest first; otherwise
  nothing, and nothing when `changelog.json` is empty. Closing it (button, Escape, click outside)
  stores the current version; opening `/changelog` does too. The choice and the semver order are
  pure functions in `shared/utils/changelog.ts`, with their spec.
- Entry texts are simple Markdown (paragraphs, bold, italic, code, `http(s)` links) rendered by
  `renderChangelogMarkdown()`, which escapes everything else, then bound with `[innerHTML]`
  (Angular sanitizes it again). The dialog is a native modal `<dialog>`: the page behind is inert,
  Escape closes it, `aria-modal` and `aria-labelledby` are set, the focus goes back on close.

## Verification

UI changes are checked in a real browser (the Playwright MCP from `.mcp.json`, or any browser
automation available) against `npm start`: the golden path and the edge cases (loading, empty,
error, signed out, mobile width, both themes). Most pages need the API on `http://localhost:5184`;
without it they show their error states. Building proves nothing about what renders.
Playwright artefacts go to `.playwright-mcp/` (git-ignored).

## Deployment

`Dockerfile`: `node:26.15.0-alpine` runs `npm ci && npm run build`, then `nginx:1.30-alpine` serves
`dist/gameon-front/browser` with `nginx.conf` (port 80, SPA fallback, no cache on `index.html` and
the service worker files, a MIME type for `site.webmanifest`). The service worker
(`ngsw-config.json`) runs in production builds only; `AppComponent` reloads on a new version.

## Git

- Branch `features/<topic>` off `main`, open a pull request on `LeadOn/GameOn-Front`, merge into
  `main`. One subject per commit, conventional prefixes (`feat`, `fix`, `docs`, `build`, `style`,
  `perf`, `chore`).
- `.gitattributes` forces LF line endings (a Windows checkout with `core.autocrlf` otherwise gets
  CRLF and Prettier flags every file). Keep it.
- `.gitignore` is a broad template: it ignores any folder named `release/` (and `build/`, `bin/`,
  `obj/`…). Check `git status --untracked-files=all` after adding a folder: an ignored one is neither
  committed nor scanned by Tailwind.
- **Release** (no CI: by hand, on a `chore: release <version>` branch):
  1. `npm version <version> --no-git-tag-version` bumps `package.json` and the lockfile, then its
     `version` hook runs `changelog:release`: the fragments become a release at the top of
     `changelog.json` and `CHANGELOG.md`, are deleted, and the three paths are staged. If the hook
     fails (no fragment, an invalid one), `package.json` is already bumped: fix the fragments and run
     `npm run changelog:release` (`-- --allow-empty` for a release with nothing visible,
     `-- --title "…"` to give it a title).
  2. Update the README's version badge, commit `chore: release <version>`, merge into `main`.
  3. Tag the merge commit and publish the notes: tags carry no `v` (`9.0.0`), so
     `npm run --silent changelog:notes -- <version> | gh release create <version> --title "…" --notes-file -`.
- A change to the stack, the architecture, a convention or a feature updates this file and the
  README in the same pull request.

## Known gaps

Fix them deliberately, one change at a time.

- **Tokens in `localStorage`**: the long-lived `offline_access` refresh token is readable by any
  script on the origin. The real fix is server-side sign-in (as JungleDiff did), together with a
  Content-Security-Policy, which nginx does not send yet.
- **nginx**: no gzip, no long cache for hashed files, no security headers, runs as root, no
  `HEALTHCHECK`; no `.dockerignore`, so the build context carries `node_modules` and `.git`.
- **Fonts** come from Google Fonts; self-host them with the CSP work.
- **Tests**: only the route guard, `shared/utils/changelog.ts` and `shared/utils/api-errors.ts`
  have specs. Next: the rest of
  `shared/utils`, the token persistence, the admin breadcrumb.
- **Deprecated packages**: `@angular/animations` (imported, unused) and
  `@angular/platform-browser-dynamic` (replace with `platformBrowser()`).
- **Modernization path**, in this order: `inject()` everywhere, signals and signal inputs, then
  `OnPush`, shared loading helpers (the `Load` pattern is repeated ~27 times), standalone
  components with `provideRouter`, zoneless change detection, NgRx replaced by a signal service.
  Also: route titles (the tab always reads "GameOn!"), helpers duplicated across components
  (`initials()`, `hasPicture()`), `HttpParams` instead of concatenated query strings.
