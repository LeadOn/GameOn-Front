import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { formatDate } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  faArrowRight,
  faChevronDown,
  faSliders,
} from '@fortawesome/free-solid-svg-icons';
import { environment } from '../../../environments/environment';
import { Platform } from '../../shared/classes/common/Platform';
import { Player } from '../../shared/classes/common/Player';
import { FifaGamePlayed } from '../../shared/classes/fifa/FifaGamePlayed';
import { GameOnPlatformService } from '../../shared/services/common/gameon-platform.service';
import { GameOnPlayerService } from '../../shared/services/common/gameon-player.service';
import { GameOnGameService } from '../../shared/services/fifa/gameon-game.service';
import { Load } from '../../shared/utils/fifa-games';

const FILTERS_OPEN_KEY = 'gameon-fifa-show-filters';
const DEFAULT_COUNT = 20;

interface Filters {
  count: number;
  platformId: number;
  /** `yyyy-MM-dd` from a date input, or '' */
  from: string;
  to: string;
}

interface GameDay {
  key: string;
  label: string;
  games: FifaGamePlayed[];
}

/** /fifa: every game of the crew, newest first, grouped by day. */
@Component({
  selector: 'app-fifa-home',
  templateUrl: './fifa-home.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false,
})
export class FifaHomeComponent implements OnInit {
  private readonly gameService = inject(GameOnGameService);
  private readonly platformService = inject(GameOnPlatformService);
  private readonly playerService = inject(GameOnPlayerService);
  private readonly destroyRef = inject(DestroyRef);

  readonly apiUrl = environment.gameOnApiUrl;
  readonly countOptions = [10, 20, 30, 50];
  readonly arrowIcon = faArrowRight;
  readonly filtersIcon = faSliders;
  readonly chevronIcon = faChevronDown;

  /** On small screens the filters fold away; desktop always shows them. */
  readonly filtersOpen = signal<boolean>(
    localStorage.getItem(FILTERS_OPEN_KEY) === 'true',
  );

  /** What the form shows. */
  form: Filters = this.defaultFilters();
  /** What the list was loaded with, for the summary line. */
  applied: Filters = this.defaultFilters();
  rangeError = '';

  days: GameDay[] = [];
  gameCount = 0;
  gamesState: Load = 'loading';

  platforms: Platform[] = [];
  platformsError = false;

  players: Player[] = [];
  playersState: Load = 'loading';

  readonly skeletonRows = [1, 2, 3, 4, 5, 6];

  ngOnInit(): void {
    this.loadGames();
    this.loadPlatforms();
    this.loadPlayers();
  }

  get isFiltered(): boolean {
    const d = this.defaultFilters();
    const a = this.applied;
    return (
      a.count !== d.count || a.platformId !== 0 || a.from !== '' || a.to !== ''
    );
  }

  toggleFilters(): void {
    this.filtersOpen.update((open) => !open);
    localStorage.setItem(FILTERS_OPEN_KEY, String(this.filtersOpen()));
  }

  applyFilters(): void {
    const { from, to } = this.form;
    if (from && to && from > to) {
      this.rangeError = 'La date de début doit précéder la date de fin.';
      return;
    }
    this.rangeError = '';
    this.applied = { ...this.form, count: Number(this.form.count) };
    this.loadGames();
  }

  resetFilters(): void {
    this.form = this.defaultFilters();
    this.rangeError = '';
    this.applyFilters();
  }

  loadGames(): void {
    const f = this.applied;
    const plain = f.platformId === 0 && !f.from && !f.to;
    // The API keeps games played up to the end date at 00:00, so the last
    // day would be left out: ask for the day after.
    const request = plain
      ? this.gameService.getLast(f.count)
      : this.gameService.search(
          f.count,
          f.platformId,
          f.from,
          f.to ? this.nextDay(f.to) : '',
        );

    this.gamesState = 'loading';
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (games) => {
        this.days = this.groupByDay(games);
        this.gameCount = games.length;
        this.gamesState = 'ready';
      },
      error: (err) => {
        this.gamesState = 'error';
        console.error(err);
      },
    });
  }

  loadPlatforms(): void {
    this.platformsError = false;
    this.platformService
      .getAll()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (platforms) => (this.platforms = platforms),
        error: (err) => {
          this.platformsError = true;
          console.error(err);
        },
      });
  }

  loadPlayers(): void {
    this.playersState = 'loading';
    this.playerService
      .getAll()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (players) => {
          this.players = [...players].sort((a, b) =>
            a.nickname.localeCompare(b.nickname, 'fr'),
          );
          this.playersState = 'ready';
        },
        error: (err) => {
          this.playersState = 'error';
          console.error(err);
        },
      });
  }

  /** "20 derniers matchs · PS5 · du 1 oct. au 31 oct. 2025" */
  summary(): string {
    const a = this.applied;
    const parts = [
      a.platformId === 0 && !a.from && !a.to
        ? a.count + ' derniers matchs'
        : 'Jusqu’à ' + a.count + ' matchs',
    ];
    const platform = this.platforms.find((p) => p.id === Number(a.platformId));
    if (platform) parts.push(platform.name);
    if (a.from && a.from === a.to) {
      parts.push('le ' + this.shortDate(a.from));
    } else if (a.from && a.to) {
      parts.push(
        'du ' + this.shortDate(a.from) + ' au ' + this.shortDate(a.to),
      );
    } else if (a.from) {
      parts.push('depuis le ' + this.shortDate(a.from));
    } else if (a.to) {
      parts.push('jusqu’au ' + this.shortDate(a.to));
    }
    return parts.join(' · ');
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

  private groupByDay(games: FifaGamePlayed[]): GameDay[] {
    const today = formatDate(new Date(), 'yyyy-MM-dd', 'fr');
    const yesterday = formatDate(
      new Date(Date.now() - 86_400_000),
      'yyyy-MM-dd',
      'fr',
    );
    const thisYear = new Date().getFullYear();
    const days: GameDay[] = [];

    for (const game of games) {
      const key = formatDate(game.playedOn, 'yyyy-MM-dd', 'fr');
      let day = days.find((d) => d.key === key);
      if (!day) {
        const date = new Date(game.playedOn);
        const label =
          key === today
            ? 'Aujourd’hui'
            : key === yesterday
              ? 'Hier'
              : formatDate(
                  date,
                  date.getFullYear() === thisYear
                    ? 'EEEE d MMMM'
                    : 'EEEE d MMMM y',
                  'fr',
                );
        day = { key, label, games: [] };
        days.push(day);
      }
      day.games.push(game);
    }
    return days;
  }

  private nextDay(isoDay: string): string {
    const date = new Date(isoDay + 'T00:00:00');
    date.setDate(date.getDate() + 1);
    return formatDate(date, 'yyyy-MM-dd', 'fr');
  }

  private shortDate(isoDay: string): string {
    return formatDate(isoDay + 'T00:00:00', 'd MMM y', 'fr');
  }

  private defaultFilters(): Filters {
    return { count: DEFAULT_COUNT, platformId: 0, from: '', to: '' };
  }
}
