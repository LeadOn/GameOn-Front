import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  OnInit,
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { faArrowLeft, faTrophy } from '@fortawesome/free-solid-svg-icons';
import { forkJoin, Subscription } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { PlatformStatsDto } from '../../../shared/classes/common/PlatformStatsDto';
import { Player } from '../../../shared/classes/common/Player';
import { FifaGamePlayed } from '../../../shared/classes/fifa/FifaGamePlayed';
import { FifaPlayerStatsDto } from '../../../shared/classes/fifa/FifaPlayerStatsDto';
import { Season } from '../../../shared/classes/fifa/Season';
import { TopTeamStatDto } from '../../../shared/classes/fifa/TopTeamStatDto';
import { GameOnPlayerService } from '../../../shared/services/common/gameon-player.service';
import { GameOnGameService } from '../../../shared/services/fifa/gameon-game.service';
import { GameOnSeasonService } from '../../../shared/services/fifa/gameon-season.service';
import { GameResult, Load, resultFor } from '../../../shared/utils/fifa-games';

type PageState = 'loading' | 'ready' | 'error' | 'missing';

/** One of the three "favourite teams" lists. */
interface TeamList {
  title: string;
  /** "8 matchs", "4 victoires"… */
  unit: [string, string];
  teams: TopTeamStatDto[];
}

const RESULT_WORDS: Record<GameResult, string> = {
  V: 'victoire',
  N: 'nul',
  D: 'défaite',
};

/** Number of dots in a rate bar: one dot = 5 %. */
const RATE_DOTS = 20;

/** /player/:id: a player's FIFA record, by season and platform. */
@Component({
  selector: 'app-fifa-player-details',
  templateUrl: './fifa-player-details.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false,
})
export class FifaPlayerDetailsComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly playerService = inject(GameOnPlayerService);
  private readonly gameService = inject(GameOnGameService);
  private readonly seasonService = inject(GameOnSeasonService);
  private readonly destroyRef = inject(DestroyRef);

  readonly apiUrl = environment.gameOnApiUrl;
  readonly backIcon = faArrowLeft;
  readonly trophyIcon = faTrophy;
  readonly skeletonRows = [1, 2, 3, 4, 5];

  playerId = 0;
  state: PageState = 'loading';
  player?: Player;
  seasons: Season[] = [];

  // Season record
  seasonId = 0;
  platformId = 0;
  stats?: FifaPlayerStatsDto;
  statsState: Load = 'loading';

  // Last games, across seasons
  games: FifaGamePlayed[] = [];
  gamesState: Load = 'loading';

  private pageRequest?: Subscription;
  private statsRequest?: Subscription;
  private gamesRequest?: Subscription;

  ngOnInit(): void {
    this.route.paramMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        this.playerId = Number(params.get('id'));
        this.loadPage();
      });
  }

  /** The player and the seasons, then the season record and the games. */
  loadPage(): void {
    if (!Number.isInteger(this.playerId) || this.playerId <= 0) {
      this.state = 'missing';
      return;
    }
    this.pageRequest?.unsubscribe();
    this.state = 'loading';
    this.pageRequest = forkJoin({
      player: this.playerService.get(this.playerId),
      seasons: this.seasonService.getAll(),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ player, seasons }) => {
          if (!player) {
            this.state = 'missing';
            return;
          }
          this.player = player;
          this.seasons = [...seasons].reverse(); // newest first
          this.seasonId = this.seasons[0]?.id ?? 0;
          this.state = 'ready';
          this.loadStats(true);
          this.loadGames();
        },
        error: (err: HttpErrorResponse) => {
          this.state =
            err.status === 404 || err.status === 400 ? 'missing' : 'error';
          console.error(err);
        },
      });
  }

  /**
   * The chosen season's record. On the first load, an empty season (a new
   * one, say) steps back to the latest season the player played in.
   */
  loadStats(stepBack = false): void {
    this.statsRequest?.unsubscribe();
    this.statsState = 'loading';
    this.statsRequest = this.playerService
      .getStats(this.playerId, this.seasonId || undefined)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (stats) => {
          const global = stats.statsPerPlatform[0];
          const index = this.seasons.findIndex((x) => x.id === this.seasonId);
          const olderSeason = index >= 0 ? this.seasons[index + 1] : undefined;
          if (
            stepBack &&
            (!global || this.played(global) === 0) &&
            olderSeason
          ) {
            this.seasonId = olderSeason.id;
            this.loadStats(true);
            return;
          }
          this.stats = stats;
          // Keep the chosen platform if this season has it, else "Global".
          if (
            !stats.statsPerPlatform.some(
              (p) => p.platform.id === this.platformId,
            )
          ) {
            this.platformId = 0;
          }
          this.statsState = 'ready';
        },
        error: (err) => {
          this.statsState = 'error';
          console.error(err);
        },
      });
  }

  loadGames(): void {
    this.gamesRequest?.unsubscribe();
    this.gamesState = 'loading';
    this.gamesRequest = this.gameService
      .getLastByPlayer(this.playerId, 20)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (games) => {
          this.games = games.filter((g) => g.isPlayed);
          this.gamesState = 'ready';
        },
        error: (err) => {
          this.gamesState = 'error';
          console.error(err);
        },
      });
  }

  selectSeason(value: string): void {
    this.seasonId = Number(value);
    this.loadStats();
  }

  selectPlatform(id: number): void {
    this.platformId = id;
  }

  // View helpers -------------------------------------------------------------

  get seasonName(): string {
    return this.seasons.find((s) => s.id === this.seasonId)?.name ?? '';
  }

  /** Platforms the player played on this season ("Global" first). */
  get platforms(): PlatformStatsDto[] {
    return this.stats?.statsPerPlatform ?? [];
  }

  get record(): PlatformStatsDto | undefined {
    return (
      this.platforms.find((p) => p.platform.id === this.platformId) ??
      this.platforms[0]
    );
  }

  /** "Aucun match en Saison 2026 sur PS5." */
  emptyLabel(record: PlatformStatsDto): string {
    const season = this.seasonName ? 'en ' + this.seasonName : 'cette saison';
    const platform =
      record.platform.id !== 0 ? ' sur ' + record.platform.name : '';
    return 'Aucun match ' + season + platform + '.';
  }

  played(stats: PlatformStatsDto): number {
    return stats.wins + stats.draws + stats.losses;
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

  get teamLists(): TeamList[] {
    const stats = this.stats;
    if (!stats) {
      return [];
    }
    return [
      {
        title: 'Plus jouées',
        unit: ['match', 'matchs'],
        teams: stats.mostPlayedTeams,
      },
      {
        title: 'Meilleures',
        unit: ['victoire', 'victoires'],
        teams: stats.mostWinsTeams,
      },
      {
        title: 'Pires',
        unit: ['défaite', 'défaites'],
        teams: stats.mostLossesTeams,
      },
    ];
  }

  teamCrest(entry: TopTeamStatDto): string {
    return 'assets/img/fifa/teams/' + (entry.fifaTeam?.id ?? 0) + '.png';
  }

  /** Last results, oldest first, to read left to right. */
  get form(): GameResult[] {
    return [...this.games].reverse().map((g) => resultFor(g, this.playerId));
  }

  formLabel(): string {
    return (
      'Forme, du plus ancien au plus récent : ' +
      this.form.map((r) => RESULT_WORDS[r]).join(', ')
    );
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
