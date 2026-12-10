import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  OnInit,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Store } from '@ngrx/store';
import { filter, Observable, take } from 'rxjs';
import Keycloak from 'keycloak-js';
import { HomeDataDto } from '../../shared/classes/common/HomeDataDto';
import { Player } from '../../shared/classes/common/Player';
import { PlatformStatsDto } from '../../shared/classes/common/PlatformStatsDto';
import { FifaGamePlayed } from '../../shared/classes/fifa/FifaGamePlayed';
import { GameOnCommonService } from '../../shared/services/common/gameon-common.service';
import { GameOnPlayerService } from '../../shared/services/common/gameon-player.service';
import { setPlayerStats } from '../../core/store/actions/player.actions';
import { GameOnGameService } from '../../shared/services/fifa/gameon-game.service';
import { GameResult, Load, resultFor } from '../../shared/utils/fifa-games';

/** Played games fetched for the hero (first) and the results list. */
const LAST_GAMES = 7;
/** Planned games shown in "À jouer". */
const PLANNED_GAMES = 3;
/** Games behind the dot row of "Ma saison". */
const FORM_GAMES = 20;

@Component({
  selector: 'app-home',
  templateUrl: './home.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false,
})
export class HomeComponent implements OnInit {
  private readonly keycloak = inject(Keycloak);
  private readonly store = inject(
    Store<{ player: Player; globalStats: PlatformStatsDto }>,
  );
  private readonly commonService = inject(GameOnCommonService);
  private readonly gameService = inject(GameOnGameService);
  private readonly playerService = inject(GameOnPlayerService);
  private readonly destroyRef = inject(DestroyRef);

  readonly isLoggedIn = this.keycloak.authenticated === true;
  readonly player$: Observable<Player> = this.store.select('player');

  /** Signed-in player's id, known once the store has it. */
  private playerId = 0;

  homeData?: HomeDataDto;
  homeState: Load = 'loading';

  lastGame?: FifaGamePlayed;
  results: FifaGamePlayed[] = [];
  gamesState: Load = 'loading';

  planned: FifaGamePlayed[] = [];
  plannedState: Load = 'loading';

  /** Current-season record; the store's copy starts at zero, so not used. */
  seasonStats?: PlatformStatsDto;
  statsState: Load = 'loading';

  /** The player's last results, oldest first. */
  form: GameResult[] = [];
  formState: Load = 'loading';

  ngOnInit(): void {
    this.loadHome();
    this.loadGames();

    if (this.isLoggedIn) {
      // The store gets the player once AppComponent's /player/me answers.
      this.player$
        .pipe(
          filter((player) => player.id > 0),
          take(1),
          takeUntilDestroyed(this.destroyRef),
        )
        .subscribe((player) => {
          this.playerId = player.id;
          this.loadPlanned();
          this.loadStats();
          this.loadForm();
        });
    }
  }

  loadHome(): void {
    this.homeState = 'loading';
    this.commonService
      .getHomeData()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data) => {
          this.homeData = data;
          this.homeState = 'ready';
        },
        error: (err) => {
          this.homeState = 'error';
          console.error(err);
        },
      });
  }

  loadGames(): void {
    this.gamesState = 'loading';
    this.gameService
      .getLast(LAST_GAMES)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (games) => {
          const played = games.filter((g) => g.isPlayed);
          this.lastGame = played[0];
          this.results = played.slice(1);
          this.gamesState = 'ready';
        },
        error: (err) => {
          this.gamesState = 'error';
          console.error(err);
        },
      });
  }

  loadPlanned(): void {
    this.plannedState = 'loading';
    this.gameService
      .getPlanned(this.playerId, PLANNED_GAMES)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (games) => {
          this.planned = games;
          this.plannedState = 'ready';
        },
        error: (err) => {
          this.plannedState = 'error';
          console.error(err);
        },
      });
  }

  loadStats(): void {
    this.statsState = 'loading';
    this.playerService
      .getStats(this.playerId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data) => {
          this.seasonStats =
            data.statsPerPlatform?.[0] ?? new PlatformStatsDto();
          this.store.dispatch(
            setPlayerStats({ globalStats: this.seasonStats }),
          );
          this.statsState = 'ready';
        },
        error: (err) => {
          this.statsState = 'error';
          console.error(err);
        },
      });
  }

  loadForm(): void {
    this.formState = 'loading';
    this.gameService
      .getLastByPlayer(this.playerId, FORM_GAMES)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (games) => {
          this.form = games
            .filter((g) => g.isPlayed)
            .map((g) => resultFor(g, this.playerId))
            .reverse();
          this.formState = 'ready';
        },
        error: (err) => {
          this.formState = 'error';
          console.error(err);
        },
      });
  }

  retrySeason(): void {
    this.loadStats();
    this.loadForm();
  }

  login(): void {
    this.keycloak.login();
  }
}
