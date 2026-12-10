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
import {
  faArrowLeft,
  faArrowUpRightFromSquare,
  faChevronDown,
  faTrophy,
} from '@fortawesome/free-solid-svg-icons';
import { Store } from '@ngrx/store';
import Keycloak from 'keycloak-js';
import { catchError, forkJoin, of, Subscription } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import { Player } from '../../../../shared/classes/common/Player';
import { FifaGamePlayed } from '../../../../shared/classes/fifa/FifaGamePlayed';
import { FifaTeam } from '../../../../shared/classes/fifa/FifaTeam';
import { Tournament } from '../../../../shared/classes/fifa/Tournament';
import { TournamentPlayerDto } from '../../../../shared/classes/fifa/TournamentPlayerDto';
import { GameOnFifaTeamService } from '../../../../shared/services/fifa/gameon-fifateam.service';
import { GameOnGameService } from '../../../../shared/services/fifa/gameon-game.service';
import { GameOnTournamentService } from '../../../../shared/services/fifa/gameon-tournament.service';
import { Load } from '../../../../shared/utils/fifa-games';
import {
  TournamentState,
  tournamentStateClass,
  tournamentStateLabel,
} from '../../../../shared/utils/tournaments';

type PageState = 'loading' | 'ready' | 'error' | 'missing';

/** Played games of one phase, newest phase first. */
interface PhaseGroup {
  key: string;
  label: string;
  games: FifaGamePlayed[];
}

const RULES_KEY = 'gameon-tournament-show-rules';
const BRACKET_KEY = 'gameon-tournament-show-bracket';

function readFlag(key: string): boolean {
  try {
    return JSON.parse(window.localStorage.getItem(key) ?? 'true') !== false;
  } catch {
    return true;
  }
}

/** /fifa/tournaments/:id: one tournament, its standings and its games. */
@Component({
  selector: 'app-tournaments-details',
  templateUrl: './tournaments-details.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false,
})
export class TournamentsDetailsComponent implements OnInit {
  private readonly keycloak = inject(Keycloak);
  private readonly route = inject(ActivatedRoute);
  private readonly tournamentService = inject(GameOnTournamentService);
  private readonly fifaTeamService = inject(GameOnFifaTeamService);
  private readonly gameService = inject(GameOnGameService);
  private readonly store = inject<Store<{ player: Player }>>(Store);
  private readonly destroyRef = inject(DestroyRef);

  readonly apiUrl = environment.gameOnApiUrl;
  readonly backIcon = faArrowLeft;
  readonly trophyIcon = faTrophy;
  readonly chevronIcon = faChevronDown;
  readonly externalIcon = faArrowUpRightFromSquare;
  readonly skeletonRows = [1, 2, 3];
  readonly stateLabel = tournamentStateLabel;
  readonly stateClass = tournamentStateClass;

  readonly isLoggedIn = this.keycloak.authenticated === true;
  readonly isAdmin =
    this.isLoggedIn && this.keycloak.hasRealmRole('gameon_admin');

  tournamentId = 0;
  state: PageState = 'loading';
  tournament?: Tournament;
  playerId = 0;

  // Games
  gamesState: Load = 'loading';
  planned: FifaGamePlayed[] = [];
  played: FifaGamePlayed[] = [];

  // Sign-up (signed-in players, before the qualifiers)
  subscription: TournamentPlayerDto | null = null;
  fifaTeams: FifaTeam[] = [];
  teamsState: Load = 'loading';
  selectedTeam: number | null = null;
  signUpSaving = false;
  signUpError = '';
  signUpMessage = '';

  // Folded parts, remembered on this device
  rulesOpen = readFlag(RULES_KEY);
  bracketOpen = readFlag(BRACKET_KEY);

  private pageRequest?: Subscription;
  private gamesRequest?: Subscription;

  ngOnInit(): void {
    this.route.paramMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        this.tournamentId = Number(params.get('id'));
        this.loadPage();
      });

    this.store
      .select('player')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((player) => (this.playerId = player?.id ?? 0));
  }

  loadPage(): void {
    if (!Number.isInteger(this.tournamentId) || this.tournamentId <= 0) {
      this.state = 'missing';
      return;
    }
    this.pageRequest?.unsubscribe();
    this.state = 'loading';
    this.signUpError = '';
    this.signUpMessage = '';
    this.pageRequest = forkJoin({
      tournament: this.tournamentService.getById(this.tournamentId),
      // Answers an error when the player has not signed up: that is "no".
      subscription: this.isLoggedIn
        ? this.tournamentService
            .checkPlayerSubscription(this.tournamentId)
            .pipe(catchError(() => of(null)))
        : of(null),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ tournament, subscription }) => {
          if (!tournament) {
            this.state = 'missing';
            return;
          }
          this.tournament = tournament;
          this.subscription = subscription?.team ? subscription : null;
          this.state = 'ready';
          this.loadGames();
          if (this.canSignUp) {
            this.loadTeams();
          }
        },
        error: (err: HttpErrorResponse) => {
          this.state =
            err.status === 404 || err.status === 400 ? 'missing' : 'error';
          console.error(err);
        },
      });
  }

  loadGames(): void {
    this.gamesRequest?.unsubscribe();
    this.gamesState = 'loading';
    this.gamesRequest = forkJoin({
      planned: this.gameService.getByTournament(this.tournamentId, false),
      played: this.gameService.getByTournament(this.tournamentId, true),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ planned, played }) => {
          const byDate = (a: FifaGamePlayed, b: FifaGamePlayed) =>
            new Date(b.playedOn).getTime() - new Date(a.playedOn).getTime();
          this.planned = [...planned].sort(byDate).reverse(); // soonest first
          this.played = [...played].sort(byDate);
          this.gamesState = 'ready';
        },
        error: (err) => {
          this.gamesState = 'error';
          console.error(err);
        },
      });
  }

  loadTeams(): void {
    if (this.fifaTeams.length > 0) {
      this.preselectTeam();
      return;
    }
    this.teamsState = 'loading';
    this.fifaTeamService
      .getAll()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (teams) => {
          this.fifaTeams = [...teams].sort((a, b) =>
            a.name.localeCompare(b.name, 'fr'),
          );
          this.teamsState = 'ready';
          this.preselectTeam();
        },
        error: (err) => {
          this.teamsState = 'error';
          console.error(err);
        },
      });
  }

  private preselectTeam(): void {
    this.selectedTeam = this.subscription?.team.id ?? null;
  }

  // Sign-up -------------------------------------------------------------------

  /** Sign-up stays open while the tournament is a draft or planned. */
  get canSignUp(): boolean {
    return (
      this.isLoggedIn &&
      !!this.tournament &&
      this.tournament.state < TournamentState.Qualifiers
    );
  }

  get signUpChanged(): boolean {
    return (
      this.selectedTeam != null &&
      this.selectedTeam !== this.subscription?.team.id
    );
  }

  saveSignUp(): void {
    const team = this.selectedTeam;
    if (team == null || this.signUpSaving) {
      this.signUpError = 'Choisissez un club.';
      return;
    }
    const update = this.subscription != null;
    this.signUpSaving = true;
    this.signUpError = '';
    this.signUpMessage = '';
    const request = update
      ? this.tournamentService.updateSubscription(this.tournamentId, team)
      : this.tournamentService.subscribe(this.tournamentId, team);
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.signUpSaving = false;
        const club = this.fifaTeams.find((t) => t.id === team)?.name ?? '';
        this.signUpMessage = update
          ? 'Club modifié : ' + club + '.'
          : 'Inscription enregistrée avec ' + club + '.';
        this.refreshTournament();
      },
      error: (err) => {
        this.signUpSaving = false;
        this.signUpError = update
          ? "Le club n'a pas pu être modifié. Réessayez."
          : "L'inscription n'a pas pu être enregistrée. Réessayez.";
        console.error(err);
      },
    });
  }

  /** Reloads the players and the sign-up without blanking the page. */
  private refreshTournament(): void {
    forkJoin({
      tournament: this.tournamentService.getById(this.tournamentId),
      subscription: this.tournamentService
        .checkPlayerSubscription(this.tournamentId)
        .pipe(catchError(() => of(null))),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ tournament, subscription }) => {
          this.tournament = tournament;
          this.subscription = subscription?.team ? subscription : null;
          this.preselectTeam();
        },
        error: (err) => console.error(err),
      });
  }

  // Folding -------------------------------------------------------------------

  toggleRules(): void {
    this.rulesOpen = !this.rulesOpen;
    window.localStorage.setItem(RULES_KEY, JSON.stringify(this.rulesOpen));
  }

  toggleBracket(): void {
    this.bracketOpen = !this.bracketOpen;
    window.localStorage.setItem(BRACKET_KEY, JSON.stringify(this.bracketOpen));
  }

  // View helpers --------------------------------------------------------------

  get winnerEntry(): TournamentPlayerDto | undefined {
    const t = this.tournament;
    if (!t?.winnerId) {
      return undefined;
    }
    return t.players.find((p) => p.player.id === t.winnerId);
  }

  /** The bracket is embedded only from Challonge. */
  get challongeUrl(): string | null {
    const url = this.tournament?.phase2ChallongeUrl?.trim();
    return url && url.startsWith('https://challonge.com/') ? url : null;
  }

  /** The signed-in player's games still to play in this tournament. */
  get myPlanned(): FifaGamePlayed[] {
    if (this.playerId <= 0) {
      return [];
    }
    return this.planned.filter((g) =>
      [...g.team1.players, ...g.team2.players].some(
        (p) => p.id === this.playerId,
      ),
    );
  }

  get playedByPhase(): PhaseGroup[] {
    const groups = new Map<number, FifaGamePlayed[]>();
    for (const game of this.played) {
      const phase = game.phase ?? 0;
      groups.set(phase, [...(groups.get(phase) ?? []), game]);
    }
    return [...groups.entries()]
      .sort(([a], [b]) => b - a)
      .map(([phase, games]) => ({
        key: 'phase-' + phase,
        label:
          phase === 2
            ? 'Phase finale'
            : phase
              ? 'Phase ' + phase
              : 'Hors phase',
        games,
      }));
  }

  logoSrc(): string {
    return this.apiUrl + '/fifa/tournament/' + this.tournamentId + '/logo';
  }

  teamCrest(team: FifaTeam): string {
    return 'assets/img/fifa/teams/' + team.id + '.png';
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
