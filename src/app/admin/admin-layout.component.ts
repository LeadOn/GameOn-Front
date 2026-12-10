import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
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

/** The admin shell: a header, a side navigation and the page. */
@Component({
  selector: 'app-admin-layout',
  templateUrl: './admin-layout.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false,
})
export class AdminLayoutComponent {
  private readonly keycloak = inject(Keycloak);

  readonly logoutIcon = faArrowRightFromBracket;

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

  get userName(): string {
    const token = this.keycloak.tokenParsed;
    return token?.['preferred_username'] ?? token?.['name'] ?? 'Admin';
  }

  logout(): void {
    // Without this, the tokens kept for offline sessions would sign the
    // admin back in on the next visit.
    clearStoredKeycloakTokens();
    window.location.replace(
      environment.keycloak.url + 'realms/gameon/protocol/openid-connect/logout',
    );
  }
}
