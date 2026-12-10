import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  OnInit,
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { faArrowLeft } from '@fortawesome/free-solid-svg-icons';
import { forkJoin } from 'rxjs';
import { Platform } from '../../../../shared/classes/common/Platform';
import { FifaGamePlayed } from '../../../../shared/classes/fifa/FifaGamePlayed';
import { FifaTeam } from '../../../../shared/classes/fifa/FifaTeam';
import { Tournament } from '../../../../shared/classes/fifa/Tournament';
import { GameOnPlatformService } from '../../../../shared/services/common/gameon-platform.service';
import { GameOnFifaTeamService } from '../../../../shared/services/fifa/gameon-fifateam.service';
import { GameOnGameService } from '../../../../shared/services/fifa/gameon-game.service';
import { GameOnTournamentService } from '../../../../shared/services/fifa/gameon-tournament.service';
import { gameDate, teamLabel } from '../../../../shared/utils/fifa-games';
import { UpdateGame } from '../../../shared/classes/UpdateGame';
import { GameOnAdminService } from '../../../shared/services/gameon-admin.service';

type PageState = 'loading' | 'ready' | 'error' | 'missing';
type Side = 1 | 2;

const SCORE_VALIDATORS = [
  Validators.required,
  Validators.min(0),
  Validators.max(99),
  Validators.pattern(/^\d+$/),
];

/** /admin/fifa/games/edit/:id: fix a game, or delete it. */
@Component({
  selector: 'app-admin-fifa-game-edit',
  templateUrl: './admin-fifa-game-edit.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false,
})
export class AdminFifaGameEditComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly gameService = inject(GameOnGameService);
  private readonly platformService = inject(GameOnPlatformService);
  private readonly fifaTeamService = inject(GameOnFifaTeamService);
  private readonly tournamentService = inject(GameOnTournamentService);
  private readonly adminService = inject(GameOnAdminService);
  private readonly destroyRef = inject(DestroyRef);

  readonly backIcon = faArrowLeft;
  readonly sides: Side[] = [1, 2];
  readonly teamLabel = teamLabel;
  readonly gameDate = gameDate;

  gameId = 0;
  state: PageState = 'loading';
  game?: FifaGamePlayed;
  platforms: Platform[] = [];
  tournaments: Tournament[] = [];
  fifaTeams: FifaTeam[] = [];
  private teamsById = new Map<number, FifaTeam>();
  private teamsByName = new Map<string, FifaTeam>();

  submitted = false;
  saving = false;
  saveError = '';
  saveMessage = '';

  confirmingDelete = false;
  deleting = false;
  deleteError = '';

  readonly form = new FormGroup({
    score1: new FormControl<number | null>(0, SCORE_VALIDATORS),
    score2: new FormControl<number | null>(0, SCORE_VALIDATORS),
    club1: new FormControl('', { nonNullable: true }),
    club2: new FormControl('', { nonNullable: true }),
    platform: new FormControl<number | null>(null, Validators.required),
    tournament: new FormControl<number | null>(null),
    phase: new FormControl<number | null>(null),
    isPlayed: new FormControl(false, { nonNullable: true }),
  });

  ngOnInit(): void {
    this.route.paramMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        this.gameId = Number(params.get('id'));
        this.load();
      });
  }

  load(): void {
    if (!Number.isInteger(this.gameId) || this.gameId <= 0) {
      this.state = 'missing';
      return;
    }
    this.state = 'loading';
    this.saveError = '';
    this.saveMessage = '';
    this.confirmingDelete = false;
    forkJoin({
      game: this.gameService.getById(this.gameId),
      platforms: this.platformService.getAll(),
      teams: this.fifaTeamService.getAll(),
      tournaments: this.tournamentService.getAll(),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ game, platforms, teams, tournaments }) => {
          if (!game) {
            this.state = 'missing';
            return;
          }
          this.platforms = platforms;
          this.tournaments = [...tournaments].sort(
            (a, b) =>
              new Date(b.plannedFrom).getTime() -
              new Date(a.plannedFrom).getTime(),
          );
          this.fifaTeams = [...teams].sort((a, b) =>
            a.name.localeCompare(b.name, 'fr'),
          );
          this.teamsById = new Map(teams.map((t) => [t.id, t]));
          this.teamsByName = new Map(
            teams.map((t) => [t.name.trim().toLocaleLowerCase('fr'), t]),
          );
          this.fill(game);
          this.state = 'ready';
        },
        error: (err: HttpErrorResponse) => {
          this.state =
            err.status === 404 || err.status === 400 ? 'missing' : 'error';
          console.error(err);
        },
      });
  }

  private fill(game: FifaGamePlayed): void {
    this.game = game;
    this.submitted = false;
    this.form.reset({
      score1: game.team1.score,
      score2: game.team2.score,
      club1: this.teamsById.get(game.team1.fifaTeamId)?.name ?? '',
      club2: this.teamsById.get(game.team2.fifaTeamId)?.name ?? '',
      platform: game.platformId || null,
      tournament: game.tournamentId ?? null,
      phase:
        game.tournamentId && game.phase && game.phase > 0 ? game.phase : null,
      isPlayed: game.isPlayed,
    });
  }

  // Clubs ----------------------------------------------------------------------

  private clubControl(side: Side): FormControl<string> {
    return side === 1 ? this.form.controls.club1 : this.form.controls.club2;
  }

  club(side: Side): FifaTeam | undefined {
    const name = this.clubControl(side).value.trim().toLocaleLowerCase('fr');
    return name ? this.teamsByName.get(name) : undefined;
  }

  clubUnknown(side: Side): boolean {
    return !!this.clubControl(side).value.trim() && !this.club(side);
  }

  /** The API cannot take a club away: an emptied field keeps the old one. */
  clubKept(side: Side): boolean {
    const team = side === 1 ? this.game?.team1 : this.game?.team2;
    return !this.clubControl(side).value.trim() && !!team?.fifaTeamId;
  }

  crest(team: FifaTeam): string {
    return 'assets/img/fifa/teams/' + team.id + '.png';
  }

  // Scores ---------------------------------------------------------------------

  scoreControl(side: Side): FormControl<number | null> {
    return side === 1 ? this.form.controls.score1 : this.form.controls.score2;
  }

  scoreInvalid(side: Side): boolean {
    const control = this.scoreControl(side);
    return (this.submitted || control.touched) && control.invalid;
  }

  lineUp(side: Side): string {
    const team = side === 1 ? this.game?.team1 : this.game?.team2;
    return team ? teamLabel(team) : 'Équipe ' + side;
  }

  // Tournament -----------------------------------------------------------------

  get inTournament(): boolean {
    return this.form.controls.tournament.value != null;
  }

  /** Flipping "joué" makes the API date the game now. */
  get playedFlipped(): boolean {
    return (
      !!this.game && this.form.controls.isPlayed.value !== this.game.isPlayed
    );
  }

  get problems(): string[] {
    const list: string[] = [];
    for (const side of this.sides) {
      if (this.scoreControl(side).invalid) {
        list.push('Score de l’équipe ' + side + ' : un nombre entre 0 et 99.');
      }
      if (this.clubUnknown(side)) {
        list.push(
          'Club inconnu pour l’équipe ' +
            side +
            ' : choisissez-le dans la liste.',
        );
      }
    }
    if (this.form.controls.platform.invalid) {
      list.push('Choisissez une plateforme.');
    }
    return list;
  }

  // Save and delete ------------------------------------------------------------

  save(): void {
    this.submitted = true;
    this.saveError = '';
    this.saveMessage = '';
    if (this.saving || this.problems.length > 0) {
      return;
    }
    const value = this.form.getRawValue();
    const update: UpdateGame = {
      Id: this.gameId,
      PlatformId: value.platform as number,
      // null keeps the current club: the API cannot remove one.
      FifaTeam1: this.club(1)?.id ?? null,
      FifaTeam2: this.club(2)?.id ?? null,
      TeamScore1: Number(value.score1),
      TeamScore2: Number(value.score2),
      isPlayed: value.isPlayed,
      tournamentId: value.tournament ?? null,
      phase: value.tournament != null ? value.phase : null,
    };
    this.saving = true;
    this.adminService
      .updateGame(update)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.saving = false;
          this.saveMessage = 'Match enregistré.';
          this.refresh();
        },
        error: (err) => {
          this.saving = false;
          this.saveError =
            "Le match n'a pas pu être enregistré. Vérifiez les valeurs et réessayez.";
          console.error(err);
        },
      });
  }

  /** Reloads the game after a save, keeping the page and its message. */
  private refresh(): void {
    this.gameService
      .getById(this.gameId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (game) => this.fill(game),
        error: (err) => console.error(err),
      });
  }

  deleteGame(): void {
    if (this.deleting) {
      return;
    }
    this.deleting = true;
    this.deleteError = '';
    this.adminService
      .deleteGame(this.gameId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => this.router.navigate(['/admin/fifa/games']),
        error: (err) => {
          this.deleting = false;
          this.deleteError = "Le match n'a pas pu être supprimé. Réessayez.";
          console.error(err);
        },
      });
  }
}
