import { formatDate } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  OnInit,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { faArrowLeft } from '@fortawesome/free-solid-svg-icons';
import { Store } from '@ngrx/store';
import { forkJoin } from 'rxjs';
import { Platform } from '../../../shared/classes/common/Platform';
import { Player } from '../../../shared/classes/common/Player';
import { FifaTeam } from '../../../shared/classes/fifa/FifaTeam';
import { GameOnPlatformService } from '../../../shared/services/common/gameon-platform.service';
import { GameOnPlayerService } from '../../../shared/services/common/gameon-player.service';
import { GameOnFifaTeamService } from '../../../shared/services/fifa/gameon-fifateam.service';
import { GameOnGameService } from '../../../shared/services/fifa/gameon-game.service';

type Side = 1 | 2;
type PageState = 'loading' | 'ready' | 'error';

const PLATFORM_KEY = 'gameon-create-platform';
/** A game declared a few minutes "in the future" is a clock drift, not an error. */
const CLOCK_SLACK_MS = 5 * 60 * 1000;

function localDateTime(date: Date): string {
  return formatDate(date, "yyyy-MM-dd'T'HH:mm", 'fr');
}

/** /fifa/create: declare a game already played. */
@Component({
  selector: 'app-fifa-create-game',
  templateUrl: './fifa-create-game.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false,
})
export class FifaCreateGameComponent implements OnInit {
  private readonly playerService = inject(GameOnPlayerService);
  private readonly platformService = inject(GameOnPlatformService);
  private readonly fifaTeamService = inject(GameOnFifaTeamService);
  private readonly gameService = inject(GameOnGameService);
  private readonly router = inject(Router);
  private readonly store = inject<Store<{ player: Player }>>(Store);
  private readonly destroyRef = inject(DestroyRef);

  readonly backIcon = faArrowLeft;
  readonly sides: Side[] = [1, 2];

  state: PageState = 'loading';
  players: Player[] = [];
  platforms: Platform[] = [];
  fifaTeams: FifaTeam[] = [];
  private teamsByName = new Map<string, FifaTeam>();

  /** Player ids of each side. */
  lineUp: Record<Side, number[]> = { 1: [], 2: [] };
  private meId = 0;

  submitted = false;
  saving = false;
  saveError = '';
  maxPlayedOn = localDateTime(new Date());

  readonly form = new FormGroup({
    score1: new FormControl<number | null>(null, [
      Validators.required,
      Validators.min(0),
      Validators.max(99),
      Validators.pattern(/^\d+$/),
    ]),
    score2: new FormControl<number | null>(null, [
      Validators.required,
      Validators.min(0),
      Validators.max(99),
      Validators.pattern(/^\d+$/),
    ]),
    club1: new FormControl('', { nonNullable: true }),
    club2: new FormControl('', { nonNullable: true }),
    platform: new FormControl<number | null>(null, Validators.required),
    playedOn: new FormControl(this.maxPlayedOn, {
      nonNullable: true,
      validators: Validators.required,
    }),
  });

  ngOnInit(): void {
    this.store
      .select('player')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((player) => {
        this.meId = player?.id ?? 0;
        this.preselectMe();
      });
    this.load();
  }

  load(): void {
    this.state = 'loading';
    forkJoin({
      players: this.playerService.getAll(),
      platforms: this.platformService.getAll(),
      teams: this.fifaTeamService.getAll(),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ players, platforms, teams }) => {
          this.players = players
            .filter((p) => !p.archived)
            .sort((a, b) =>
              a.nickname.localeCompare(b.nickname, 'fr', {
                sensitivity: 'base',
              }),
            );
          this.platforms = platforms;
          this.fifaTeams = [...teams].sort((a, b) =>
            a.name.localeCompare(b.name, 'fr'),
          );
          this.teamsByName = new Map(
            teams.map((t) => [t.name.trim().toLocaleLowerCase('fr'), t]),
          );
          this.selectDefaultPlatform();
          this.preselectMe();
          this.state = 'ready';
        },
        error: (err) => {
          this.state = 'error';
          console.error(err);
        },
      });
  }

  private selectDefaultPlatform(): void {
    if (this.form.controls.platform.value != null) {
      return;
    }
    const saved = Number(window.localStorage.getItem(PLATFORM_KEY));
    const platform =
      this.platforms.find((p) => p.id === saved) ?? this.platforms[0];
    this.form.controls.platform.setValue(platform?.id ?? null);
  }

  /** The signed-in player most often plays: put them in team 1 once. */
  private preselectMe(): void {
    if (
      this.meId > 0 &&
      this.players.some((p) => p.id === this.meId) &&
      this.lineUp[1].length === 0 &&
      !this.lineUp[2].includes(this.meId)
    ) {
      this.lineUp[1] = [this.meId];
    }
  }

  // Line-ups -------------------------------------------------------------------

  isIn(side: Side, playerId: number): boolean {
    return this.lineUp[side].includes(playerId);
  }

  /** A player already on the other side cannot be picked here. */
  isTaken(side: Side, playerId: number): boolean {
    return this.lineUp[side === 1 ? 2 : 1].includes(playerId);
  }

  togglePlayer(side: Side, playerId: number): void {
    if (this.isTaken(side, playerId)) {
      return;
    }
    const ids = this.lineUp[side];
    this.lineUp[side] = ids.includes(playerId)
      ? ids.filter((id) => id !== playerId)
      : [...ids, playerId];
    this.saveError = '';
  }

  lineUpLabel(side: Side): string {
    const names = this.lineUp[side]
      .map((id) => this.players.find((p) => p.id === id)?.nickname)
      .filter((name): name is string => !!name);
    return names.length > 0 ? names.join(' · ') : 'Équipe ' + side;
  }

  // Clubs ----------------------------------------------------------------------

  private clubControl(side: Side): FormControl<string> {
    return side === 1 ? this.form.controls.club1 : this.form.controls.club2;
  }

  /** The club typed for a side, if it is one the API knows. */
  club(side: Side): FifaTeam | undefined {
    const name = this.clubControl(side).value.trim().toLocaleLowerCase('fr');
    return name ? this.teamsByName.get(name) : undefined;
  }

  /** Typed something that is not a known club. */
  clubUnknown(side: Side): boolean {
    return !!this.clubControl(side).value.trim() && !this.club(side);
  }

  crest(team: FifaTeam): string {
    return 'assets/img/fifa/teams/' + team.id + '.png';
  }

  // Scores and date ------------------------------------------------------------

  scoreControl(side: Side): FormControl<number | null> {
    return side === 1 ? this.form.controls.score1 : this.form.controls.score2;
  }

  scoreInvalid(side: Side): boolean {
    const control = this.scoreControl(side);
    return (this.submitted || control.touched) && control.invalid;
  }

  get playedOnInFuture(): boolean {
    const value = this.form.controls.playedOn.value;
    return !!value && new Date(value).getTime() > Date.now() + CLOCK_SLACK_MS;
  }

  get playedOnInvalid(): boolean {
    return (
      (this.submitted || this.form.controls.playedOn.touched) &&
      (this.form.controls.playedOn.invalid || this.playedOnInFuture)
    );
  }

  /** Every problem left, in the order of the page. */
  get problems(): string[] {
    const list: string[] = [];
    for (const side of this.sides) {
      if (this.lineUp[side].length === 0) {
        list.push('Choisissez au moins un joueur pour l’équipe ' + side + '.');
      }
      if (this.clubUnknown(side)) {
        list.push(
          'Club inconnu pour l’équipe ' +
            side +
            ' : choisissez-le dans la liste.',
        );
      }
      if (this.scoreControl(side).invalid) {
        list.push('Score de l’équipe ' + side + ' : un nombre entre 0 et 99.');
      }
    }
    if (this.form.controls.platform.invalid) {
      list.push('Choisissez une plateforme.');
    }
    if (this.form.controls.playedOn.invalid) {
      list.push('Indiquez quand le match a été joué.');
    } else if (this.playedOnInFuture) {
      list.push('La date du match ne peut pas être dans le futur.');
    }
    return list;
  }

  // Submit ---------------------------------------------------------------------

  submit(): void {
    this.submitted = true;
    this.saveError = '';
    if (this.saving || this.problems.length > 0) {
      return;
    }
    const value = this.form.getRawValue();
    const platformId = value.platform as number;
    const body = {
      TeamScore1: Number(value.score1),
      TeamScore2: Number(value.score2),
      PlatformId: platformId,
      Team1: this.lineUp[1].map(String),
      Team2: this.lineUp[2].map(String),
      FifaTeam1: this.club(1)?.id ?? 0,
      FifaTeam2: this.club(2)?.id ?? 0,
      // Local wall-clock time without an offset, as the API has always stored it.
      CreatedOn: value.playedOn + ':00',
    };
    this.saving = true;
    this.gameService
      .create(body)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (game) => {
          window.localStorage.setItem(PLATFORM_KEY, String(platformId));
          this.router.navigate(['/fifa/details', game.id]);
        },
        error: (err) => {
          this.saving = false;
          this.saveError =
            "Le match n'a pas pu être enregistré. Vérifiez les informations et réessayez.";
          console.error(err);
        },
      });
  }
}
