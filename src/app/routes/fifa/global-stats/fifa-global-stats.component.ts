import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  OnInit,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, forkJoin, of, Subscription } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { PlatformStatsDto } from '../../../shared/classes/common/PlatformStatsDto';
import { Player } from '../../../shared/classes/common/Player';
import { FifaPlayerStatsDto } from '../../../shared/classes/fifa/FifaPlayerStatsDto';
import { GlobalStatsDto } from '../../../shared/classes/fifa/GlobalStatsDto';
import { Season } from '../../../shared/classes/fifa/Season';
import { GameOnCommonService } from '../../../shared/services/common/gameon-common.service';
import { GameOnSeasonService } from '../../../shared/services/fifa/gameon-season.service';
import { Load } from '../../../shared/utils/fifa-games';

/** One of the two podium places: best or worst win rate. */
interface Place {
  key: 'best' | 'worst';
  title: string;
  player: Player;
  record: PlatformStatsDto;
}

/** Number of dots in a rate bar: one dot = 5 %. */
const RATE_DOTS = 20;

/**
 * /fifa/global-stats: the number of games ever played, and the best and the
 * worst win rate of the current season (as the API computes them).
 */
@Component({
  selector: 'app-fifa-global-stats',
  templateUrl: './fifa-global-stats.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false,
})
export class FifaGlobalStatsComponent implements OnInit {
  private readonly commonService = inject(GameOnCommonService);
  private readonly seasonService = inject(GameOnSeasonService);
  private readonly destroyRef = inject(DestroyRef);

  readonly apiUrl = environment.gameOnApiUrl;

  state: Load = 'loading';
  stats?: GlobalStatsDto;
  season: Season | null = null;
  private request?: Subscription;

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.request?.unsubscribe();
    this.state = 'loading';
    this.request = forkJoin({
      stats: this.commonService.getGlobalStats(),
      // Only a label: the page still works without it.
      season: this.seasonService.getCurrent().pipe(catchError(() => of(null))),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ stats, season }) => {
          this.stats = stats;
          this.season = season;
          this.state = 'ready';
        },
        error: (err) => {
          this.state = 'error';
          console.error(err);
        },
      });
  }

  /** Best and worst places; empty when nobody has played this season. */
  get places(): Place[] {
    const stats = this.stats;
    if (!stats) {
      return [];
    }
    const best = this.globalRecord(stats.bestPlayerStats);
    const worst = this.globalRecord(stats.worstPlayerStats);
    if (
      !stats.bestPlayer ||
      !stats.worstPlayer ||
      !best ||
      !worst ||
      this.played(best) === 0
    ) {
      return [];
    }
    return [
      {
        key: 'best',
        title: 'Meilleur joueur',
        player: stats.bestPlayer,
        record: best,
      },
      {
        key: 'worst',
        title: 'Pire joueur',
        player: stats.worstPlayer,
        record: worst,
      },
    ];
  }

  private globalRecord(
    stats: FifaPlayerStatsDto | null | undefined,
  ): PlatformStatsDto | undefined {
    return stats?.statsPerPlatform?.[0];
  }

  played(record: PlatformStatsDto): number {
    return record.wins + record.draws + record.losses;
  }

  /** "07": the scoreboard always shows two digits. */
  pad(value: number): string {
    return String(value).padStart(2, '0');
  }

  /** A rate as 20 dots, the lit ones first. */
  rateDots(rate: number): boolean[] {
    const lit = Math.round(
      (Math.max(0, Math.min(100, rate)) / 100) * RATE_DOTS,
    );
    return Array.from({ length: RATE_DOTS }, (_, i) => i < lit);
  }

  hasPicture(player: Player): boolean {
    return (
      !!player.profilePictureUrl && player.profilePictureUrl !== 'default.webp'
    );
  }

  initials(nickname: string): string {
    return nickname
      .replace(/[^\p{L}\p{N}]/gu, '')
      .slice(0, 3)
      .toUpperCase();
  }
}
