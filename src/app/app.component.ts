import {
  Component,
  inject,
  OnInit,
  ChangeDetectionStrategy,
} from '@angular/core';
import { Store } from '@ngrx/store';
import { Player } from './shared/classes/common/Player';
import { PlatformStatsDto } from './shared/classes/common/PlatformStatsDto';
import { GameOnPlayerService } from './shared/services/common/gameon-player.service';
import Keycloak from 'keycloak-js';
import { setPlayer, setPlayerStats } from './core/store/actions/player.actions';
import { KeycloakOfflinePersistenceService } from './core/keycloak/keycloak-offline-persistence.service';
import { SwUpdate, VersionReadyEvent } from '@angular/service-worker';
import { filter, switchMap, tap } from 'rxjs';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrl: './app.component.css',
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false,
})
export class AppComponent implements OnInit {
  private readonly keycloak = inject(Keycloak);
  // Injected only to force eager instantiation at bootstrap; it wires itself
  // up via the Keycloak event signal and isn't otherwise called directly.
  private readonly keycloakOfflinePersistence = inject(
    KeycloakOfflinePersistenceService,
  );
  private readonly swUpdate = inject(SwUpdate);
  private readonly playerService = inject(GameOnPlayerService);
  private readonly store = inject<Store<{ player: Player }>>(Store);

  // The root component lives as long as the app: its subscriptions need no
  // teardown.
  ngOnInit(): void {
    // Without this, the service worker keeps serving the cached build and an
    // installed PWA would stay on an old version indefinitely.
    if (this.swUpdate.isEnabled) {
      this.swUpdate.versionUpdates
        .pipe(
          filter(
            (event): event is VersionReadyEvent =>
              event.type === 'VERSION_READY',
          ),
        )
        .subscribe(() => {
          this.swUpdate
            .activateUpdate()
            .then(() => document.location.reload())
            .catch((err) => console.error('[AppComponent]', err));
        });
    }

    if (this.keycloak.authenticated !== true) {
      return;
    }

    // The signed-in player, then their stats, into the store.
    this.playerService
      .getCurrent()
      .pipe(
        tap((player) => this.store.dispatch(setPlayer({ player }))),
        switchMap((player) => this.playerService.getStats(player.id)),
      )
      .subscribe({
        next: (stats) =>
          this.store.dispatch(
            setPlayerStats({
              // A player with no game this season has no platform yet: keep
              // an empty record rather than putting undefined in the store.
              globalStats:
                stats.statsPerPlatform?.[0] ?? new PlatformStatsDto(),
            }),
          ),
        error: (err) => console.error('[AppComponent]', err),
      });
  }
}
