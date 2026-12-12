import {
  Component,
  DestroyRef,
  inject,
  OnInit,
  ChangeDetectionStrategy,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import {
  faHome,
  faPlus,
  faSoccerBall,
  faTrophy,
  faUserCircle,
} from '@fortawesome/free-solid-svg-icons';
import { Observable } from 'rxjs';
import { Store } from '@ngrx/store';
import { Player } from '../classes/common/Player';
import { FifaGamePlayed } from '../classes/fifa/FifaGamePlayed';
import { FifaTeamDto } from '../classes/fifa/FifaTeamDto';
import { GameOnGameService } from '../services/fifa/gameon-game.service';
import Keycloak from 'keycloak-js';
import { environment } from '../../../environments/environment';
import { ChangelogService } from '../../core/changelog/changelog.service';

/** Number of games shown in the score ticker above the header. */
const TICKER_GAMES = 6;

@Component({
  selector: 'app-common-layout',
  templateUrl: './common-layout.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false,
})
export class CommonLayoutComponent implements OnInit {
  private readonly keycloak = inject(Keycloak);
  private readonly gameService = inject(GameOnGameService);
  private readonly destroyRef = inject(DestroyRef);

  /** Lights the footer's "Nouveautés" link until this version is seen. */
  readonly hasUnseenChangelog = inject(ChangelogService).hasUnseen;

  player$: Observable<Player>;
  apiUrl = environment.gameOnApiUrl;

  /** Last played games, shown in the ticker; stays empty if the call fails. */
  tickerGames: FifaGamePlayed[] = [];

  isLoggedIn = false;
  userIcon = faUserCircle;
  homeIcon = faHome;
  ballIcon = faSoccerBall;
  plusIcon = faPlus;
  trophyIcon = faTrophy;

  constructor(
    private router: Router,
    private store: Store<{ player: Player }>,
  ) {
    this.player$ = store.select('player');

    this.isLoggedIn =
      this.keycloak.authenticated != null && this.keycloak.authenticated
        ? true
        : false;
  }

  ngOnInit(): void {
    this.gameService
      .getLast(TICKER_GAMES)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (games) => (this.tickerGames = games.filter((g) => g.isPlayed)),
        // The ticker is decorative: on error it simply stays hidden.
        error: (err) => {
          this.tickerGames = [];
          console.error(err);
        },
      });
  }

  login() {
    this.keycloak.login();
  }

  createMatch() {
    if (this.isLoggedIn == false) {
      this.login();
    } else {
      this.router.navigate(['/fifa/create']);
    }
  }

  /** "Zek0z" or "Zek0z / PH" for a 2v2 team. */
  teamLabel(team: FifaTeamDto): string {
    return team.players.map((p) => p.nickname).join(' / ') || '?';
  }

  /** Up to three letters for the profile button when there is no picture. */
  initials(nickname: string): string {
    return nickname
      .replace(/[^\p{L}\p{N}]/gu, '')
      .slice(0, 3)
      .toUpperCase();
  }
}
