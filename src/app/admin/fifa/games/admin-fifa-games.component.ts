import { formatDate } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  OnInit,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription } from 'rxjs';
import { Platform } from '../../../shared/classes/common/Platform';
import { FifaGamePlayed } from '../../../shared/classes/fifa/FifaGamePlayed';
import { GameOnPlatformService } from '../../../shared/services/common/gameon-platform.service';
import { GameOnGameService } from '../../../shared/services/fifa/gameon-game.service';
import { Load } from '../../../shared/utils/fifa-games';

const RESULTS_LIMIT = 100;

/** /admin/fifa/games: find a game to fix. */
@Component({
  selector: 'app-admin-fifa-games',
  templateUrl: './admin-fifa-games.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false,
})
export class AdminFifaGamesComponent implements OnInit {
  private readonly gameService = inject(GameOnGameService);
  private readonly platformService = inject(GameOnPlatformService);
  private readonly destroyRef = inject(DestroyRef);

  readonly limit = RESULTS_LIMIT;
  readonly skeletonRows = [1, 2, 3, 4, 5];

  platforms: Platform[] = [];
  games: FifaGamePlayed[] = [];
  state: Load = 'loading';

  platformId = 0;
  from = '';
  to = '';

  private request?: Subscription;

  ngOnInit(): void {
    this.platformService
      .getAll()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (platforms) => (this.platforms = platforms),
        // The filter simply offers "Toutes" then.
        error: (err) => console.error(err),
      });
    this.search();
  }

  get rangeInvalid(): boolean {
    return !!this.from && !!this.to && this.from > this.to;
  }

  get filtered(): boolean {
    return this.platformId !== 0 || !!this.from || !!this.to;
  }

  search(): void {
    if (this.rangeInvalid) {
      return;
    }
    this.request?.unsubscribe();
    this.state = 'loading';
    this.request = this.gameService
      .search(
        RESULTS_LIMIT,
        this.platformId || undefined,
        this.from,
        // The API keeps games up to the end date at 00:00.
        this.to ? this.nextDay(this.to) : '',
      )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (games) => {
          this.games = games;
          this.state = 'ready';
        },
        error: (err) => {
          this.state = 'error';
          console.error(err);
        },
      });
  }

  clear(): void {
    this.platformId = 0;
    this.from = '';
    this.to = '';
    this.search();
  }

  private nextDay(isoDay: string): string {
    const date = new Date(isoDay + 'T00:00:00');
    date.setDate(date.getDate() + 1);
    return formatDate(date, 'yyyy-MM-dd', 'fr');
  }
}
