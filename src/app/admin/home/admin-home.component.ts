import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  OnInit,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FifaGamePlayed } from '../../shared/classes/fifa/FifaGamePlayed';
import { GameOnGameService } from '../../shared/services/fifa/gameon-game.service';
import { Load } from '../../shared/utils/fifa-games';
import { AdminDashboard } from '../shared/classes/AdminDashboard';
import { GameOnAdminService } from '../shared/services/gameon-admin.service';

const LAST_GAMES = 10;

interface Counter {
  label: string;
  value: number;
  route: string;
}

/** /admin: what the platform holds, and the last games to fix. */
@Component({
  selector: 'app-admin-home',
  templateUrl: './admin-home.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false,
})
export class AdminHomeComponent implements OnInit {
  private readonly adminService = inject(GameOnAdminService);
  private readonly gameService = inject(GameOnGameService);
  private readonly destroyRef = inject(DestroyRef);

  readonly skeletonCounters = [1, 2, 3, 4, 5, 6];
  readonly skeletonRows = [1, 2, 3, 4];

  stats?: AdminDashboard;
  statsState: Load = 'loading';
  games: FifaGamePlayed[] = [];
  gamesState: Load = 'loading';

  ngOnInit(): void {
    this.loadStats();
    this.loadGames();
  }

  loadStats(): void {
    this.statsState = 'loading';
    this.adminService
      .getDashboardStats()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (stats) => {
          this.stats = stats;
          this.statsState = 'ready';
        },
        error: (err) => {
          this.statsState = 'error';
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
          this.games = games;
          this.gamesState = 'ready';
        },
        error: (err) => {
          this.gamesState = 'error';
          console.error(err);
        },
      });
  }

  get counters(): Counter[] {
    const s = this.stats;
    if (!s) {
      return [];
    }
    return [
      { label: 'Matchs', value: s.fifaGames, route: '/admin/fifa/games' },
      {
        label: 'Tournois',
        value: s.tournaments,
        route: '/admin/fifa/tournaments',
      },
      {
        label: 'Highlights',
        value: s.highlights,
        route: '/admin/fifa/highlights',
      },
      { label: 'Joueurs', value: s.players, route: '/admin/general/players' },
      { label: 'Saisons', value: s.seasons, route: '/admin/general/seasons' },
      {
        label: 'Plateformes',
        value: s.platforms,
        route: '/admin/general/platforms',
      },
    ];
  }
}
