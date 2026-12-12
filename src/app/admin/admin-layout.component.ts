import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, startWith } from 'rxjs';
import { faArrowRightFromBracket } from '@fortawesome/free-solid-svg-icons';
import Keycloak from 'keycloak-js';
import { environment } from '../../environments/environment';
import { clearStoredKeycloakTokens } from '../core/keycloak/keycloak-offline-tokens';

interface AdminNavItem {
  label: string;
  route: string;
  exact?: boolean;
}

interface AdminNavGroup {
  label: string;
  items: AdminNavItem[];
}

/** One step of the breadcrumb; `route` is set when the step is a link. */
interface AdminCrumb {
  label: string;
  route?: string;
}

/**
 * The admin shell, "la régie" behind the scoreboard: a header ruled in
 * team2, a numbered side navigation, a breadcrumb above the page and a
 * status bar saying which API the admin writes to.
 */
@Component({
  selector: 'app-admin-layout',
  templateUrl: './admin-layout.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false,
})
export class AdminLayoutComponent {
  private readonly keycloak = inject(Keycloak);
  private readonly router = inject(Router);

  readonly logoutIcon = faArrowRightFromBracket;

  /** Production writes to the live API: the header and status bar say so. */
  readonly isProduction = environment.production;
  readonly apiHost = new URL(environment.gameOnApiUrl).host;

  readonly crumbs = signal<AdminCrumb[]>([]);

  readonly navGroups: AdminNavGroup[] = [
    {
      label: 'Pilotage',
      items: [{ label: 'Tableau de bord', route: '/admin', exact: true }],
    },
    {
      label: 'FIFA',
      items: [
        { label: 'Matchs', route: '/admin/fifa/games' },
        { label: 'Tournois', route: '/admin/fifa/tournaments' },
        { label: 'Highlights', route: '/admin/fifa/highlights' },
      ],
    },
    {
      label: 'Général',
      items: [
        { label: 'Joueurs', route: '/admin/general/players' },
        { label: 'Saisons', route: '/admin/general/seasons' },
        { label: 'Plateformes', route: '/admin/general/platforms' },
      ],
    },
  ];

  constructor() {
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        startWith(null),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.crumbs.set(this.crumbsFor(this.router.url)));
  }

  get userName(): string {
    const token = this.keycloak.tokenParsed;
    return token?.['preferred_username'] ?? token?.['name'] ?? 'Admin';
  }

  logout(): void {
    // Without this, the tokens kept for offline sessions would sign the
    // admin back in on the next visit.
    clearStoredKeycloakTokens();
    // keycloak-js builds the end-session URL from its own config and sends
    // id_token_hint and post_logout_redirect_uri: no confirmation page, and
    // the admin lands back on the public site.
    this.keycloak
      .logout({ redirectUri: window.location.origin })
      .catch((err) => console.error(err));
  }

  /** Group, section and, on a create or edit page, the step within it. */
  private crumbsFor(url: string): AdminCrumb[] {
    const path = url.split(/[?#]/)[0] ?? '';
    let match: { group: AdminNavGroup; item: AdminNavItem } | null = null;
    for (const group of this.navGroups) {
      for (const item of group.items) {
        const matches = item.exact
          ? path === item.route
          : path === item.route || path.startsWith(item.route + '/');
        if (matches && item.route.length > (match?.item.route.length ?? -1)) {
          match = { group, item };
        }
      }
    }
    if (!match) {
      return [];
    }
    const rest = path.slice(match.item.route.length);
    const step = rest.startsWith('/edit/')
      ? 'Modification'
      : rest === '/create'
        ? 'Création'
        : null;
    return step
      ? [
          { label: match.group.label },
          { label: match.item.label, route: match.item.route },
          { label: step },
        ]
      : [{ label: match.group.label }, { label: match.item.label }];
  }
}
