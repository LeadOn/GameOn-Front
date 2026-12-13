import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  OnDestroy,
  OnInit,
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Observable } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import { Tournament } from '../../../../shared/classes/fifa/Tournament';
import { TournamentPlayerDto } from '../../../../shared/classes/fifa/TournamentPlayerDto';
import { GameOnTournamentService } from '../../../../shared/services/fifa/gameon-tournament.service';
import {
  badRequestReason,
  isPayloadTooLarge,
  PICTURE_MAX_BYTES,
  PICTURE_TOO_LARGE,
} from '../../../../shared/utils/api-errors';
import {
  TournamentState,
  tournamentStateClass,
  tournamentStateLabel,
} from '../../../../shared/utils/tournaments';
import { TournamentBody } from '../../../shared/classes/TournamentBody';
import { GameOnAdminService } from '../../../shared/services/gameon-admin.service';

type PageState = 'loading' | 'ready' | 'error' | 'missing';
type Confirm = 'phase1' | 'score' | 'delete' | null;
type Field =
  | 'name'
  | 'plannedFrom'
  | 'plannedTo'
  | 'winPoints'
  | 'drawPoints'
  | 'loosePoints';

const LOGO_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
const CHALLONGE = 'https://challonge.com/';
const POINTS = [
  Validators.required,
  Validators.min(0),
  Validators.max(99),
  Validators.pattern(/^\d+$/),
];

/** /admin/fifa/tournaments/edit/:id: settings, logo, players, phases. */
@Component({
  selector: 'app-admin-edit-tournament-edit',
  templateUrl: './admin-edit-tournament.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false,
})
export class AdminEditTournamentComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly tournamentService = inject(GameOnTournamentService);
  private readonly adminService = inject(GameOnAdminService);
  private readonly destroyRef = inject(DestroyRef);

  readonly states = [
    TournamentState.Draft,
    TournamentState.Planned,
    TournamentState.Qualifiers,
    TournamentState.Running,
    TournamentState.Closed,
  ];
  readonly stateLabel = tournamentStateLabel;
  readonly stateClass = tournamentStateClass;
  readonly logoTypes = LOGO_TYPES.join(',');
  readonly pointFields: { name: Field; label: string }[] = [
    { name: 'winPoints', label: 'Victoire' },
    { name: 'drawPoints', label: 'Nul' },
    { name: 'loosePoints', label: 'Défaite' },
  ];

  tournamentId = 0;
  state: PageState = 'loading';
  tournament?: Tournament;

  // Settings
  submitted = false;
  saving = false;
  saveError = '';
  saveMessage = '';

  readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(100)],
    }),
    state: new FormControl<number>(0, { nonNullable: true }),
    plannedFrom: new FormControl('', {
      nonNullable: true,
      validators: Validators.required,
    }),
    plannedTo: new FormControl('', {
      nonNullable: true,
      validators: Validators.required,
    }),
    description: new FormControl('', {
      nonNullable: true,
      validators: Validators.maxLength(5000),
    }),
    featured: new FormControl(false, { nonNullable: true }),
    winPoints: new FormControl<number | null>(3, POINTS),
    drawPoints: new FormControl<number | null>(1, POINTS),
    loosePoints: new FormControl<number | null>(0, POINTS),
    phaseOneDoubleRound: new FormControl(false, { nonNullable: true }),
    challonge: new FormControl('', {
      nonNullable: true,
      validators: Validators.maxLength(3000),
    }),
    winnerId: new FormControl<number | null>(null),
    rules: new FormControl('', {
      nonNullable: true,
      validators: Validators.maxLength(5000),
    }),
  });

  // Logo
  logoFile?: File;
  logoPreview = '';
  logoVersion = Date.now();
  logoBroken = false;
  uploading = false;
  logoError = '';
  logoMessage = '';

  // Players
  removing: number | null = null;
  confirmRemove: number | null = null;
  playersError = '';
  playersMessage = '';

  // Phases and deletion
  confirming: Confirm = null;
  running = false;
  actionError = '';
  actionMessage = '';

  ngOnInit(): void {
    this.route.paramMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        this.tournamentId = Number(params.get('id'));
        this.load();
      });
  }

  ngOnDestroy(): void {
    this.clearLogo();
  }

  load(): void {
    if (!Number.isInteger(this.tournamentId) || this.tournamentId <= 0) {
      this.state = 'missing';
      return;
    }
    this.state = 'loading';
    this.fetch(() => (this.state = 'ready'));
  }

  /** Loads the tournament; the form is refilled, messages are kept. */
  private fetch(done?: () => void): void {
    this.tournamentService
      .getById(this.tournamentId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (tournament) => {
          if (!tournament) {
            this.state = 'missing';
            return;
          }
          this.fill(tournament);
          done?.();
        },
        error: (err: HttpErrorResponse) => {
          if (this.state === 'loading') {
            this.state =
              err.status === 404 || err.status === 400 ? 'missing' : 'error';
          }
          console.error(err);
        },
      });
  }

  private fill(tournament: Tournament): void {
    this.tournament = tournament;
    this.submitted = false;
    this.form.reset({
      name: tournament.name,
      state: tournament.state,
      plannedFrom: this.day(tournament.plannedFrom),
      plannedTo: this.day(tournament.plannedTo),
      description: tournament.description ?? '',
      featured: tournament.featured,
      winPoints: tournament.winPoints,
      drawPoints: tournament.drawPoints,
      loosePoints: tournament.loosePoints,
      phaseOneDoubleRound: tournament.phaseOneDoubleRound,
      challonge: tournament.phase2ChallongeUrl ?? '',
      winnerId: tournament.winnerId || null,
      rules: tournament.rules ?? '',
    });
  }

  /** "2023-09-18T00:00:00Z" → "2023-09-18", as a date input wants it. */
  private day(value: Date | string): string {
    return String(value ?? '').slice(0, 10);
  }

  get players(): TournamentPlayerDto[] {
    return this.tournament?.players ?? [];
  }

  /** The winner may have left the tournament since: keep them selectable. */
  get winnerOutside(): number | null {
    const id = this.tournament?.winnerId;
    return id && !this.players.some((p) => p.player.id === id) ? id : null;
  }

  // Settings -------------------------------------------------------------------

  get rangeInvalid(): boolean {
    const { plannedFrom, plannedTo } = this.form.getRawValue();
    return !!plannedFrom && !!plannedTo && plannedFrom > plannedTo;
  }

  get challongeInvalid(): boolean {
    const url = this.form.controls.challonge.value.trim();
    return !!url && !url.startsWith(CHALLONGE);
  }

  invalid(name: Field): boolean {
    const control = this.form.controls[name];
    return (this.submitted || control.touched) && control.invalid;
  }

  get problems(): string[] {
    const list: string[] = [];
    const c = this.form.controls;
    if (c.name.hasError('required') || !c.name.value.trim()) {
      list.push('Donnez un nom au tournoi.');
    } else if (c.name.hasError('maxlength')) {
      list.push('Le nom dépasse 100 caractères.');
    }
    if (c.plannedFrom.invalid || c.plannedTo.invalid) {
      list.push('Indiquez les dates de début et de fin.');
    } else if (this.rangeInvalid) {
      list.push('La date de fin précède la date de début.');
    }
    if (c.winPoints.invalid || c.drawPoints.invalid || c.loosePoints.invalid) {
      list.push('Les points sont des nombres entre 0 et 99.');
    }
    if (this.challongeInvalid) {
      list.push('Le tableau doit être une adresse ' + CHALLONGE + '…');
    }
    if (c.description.invalid) {
      list.push('La présentation dépasse 5 000 caractères.');
    }
    if (c.rules.invalid) {
      list.push('Les règles dépassent 5 000 caractères.');
    }
    return list;
  }

  save(): void {
    this.submitted = true;
    this.saveError = '';
    this.saveMessage = '';
    if (this.saving || !this.tournament || this.problems.length > 0) {
      return;
    }
    const value = this.form.getRawValue();
    const body: TournamentBody = {
      name: value.name.trim(),
      state: value.state,
      plannedFrom: value.plannedFrom,
      plannedTo: value.plannedTo,
      // The API rewrites the logo as sent: keep the current one.
      logoUrl: this.tournament.logoUrl ?? null,
      phase2ChallongeUrl: value.challonge.trim() || null,
      winnerId: value.winnerId || null,
      winPoints: Number(value.winPoints),
      drawPoints: Number(value.drawPoints),
      loosePoints: Number(value.loosePoints),
      rules: value.rules.trim() || null,
      featured: value.featured,
      phaseOneDoubleRound: value.phaseOneDoubleRound,
    };
    if (value.description.trim()) {
      body.description = value.description.trim();
    }
    this.saving = true;
    this.adminService
      .updateTournament(this.tournamentId, body)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.saving = false;
          this.saveMessage = 'Tournoi enregistré.';
          this.fetch();
        },
        error: (err) => {
          this.saving = false;
          const reason = badRequestReason(err);
          this.saveError = reason
            ? "Le tournoi n'a pas été enregistré : " + reason
            : "Le tournoi n'a pas pu être enregistré. Vérifiez les valeurs et réessayez.";
          console.error(err);
        },
      });
  }

  // Logo -----------------------------------------------------------------------

  get logoUrl(): string {
    return (
      environment.gameOnApiUrl +
      '/fifa/tournament/' +
      this.tournamentId +
      '/logo?v=' +
      this.logoVersion
    );
  }

  pickLogo(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    this.clearLogo();
    this.logoError = '';
    this.logoMessage = '';
    if (!file) {
      return;
    }
    if (!LOGO_TYPES.includes(file.type)) {
      this.logoError = 'Choisissez une image JPEG, PNG, GIF ou WebP.';
      input.value = '';
      return;
    }
    if (file.size > PICTURE_MAX_BYTES) {
      this.logoError = PICTURE_TOO_LARGE + ' Choisissez une image plus légère.';
      input.value = '';
      return;
    }
    this.logoFile = file;
    this.logoPreview = URL.createObjectURL(file);
  }

  private clearLogo(): void {
    if (this.logoPreview) {
      URL.revokeObjectURL(this.logoPreview);
    }
    this.logoFile = undefined;
    this.logoPreview = '';
  }

  uploadLogo(input: HTMLInputElement): void {
    if (!this.logoFile || this.uploading) {
      return;
    }
    this.uploading = true;
    this.logoError = '';
    this.logoMessage = '';
    this.adminService
      .updateTournamentLogo(this.tournamentId, this.logoFile)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.uploading = false;
          this.clearLogo();
          input.value = '';
          this.logoBroken = false;
          this.logoVersion = Date.now();
          this.logoMessage = 'Logo envoyé.';
          // Keep the stored file name, or the next save would drop the logo.
          this.fetch();
        },
        error: (err) => {
          this.uploading = false;
          this.logoError = isPayloadTooLarge(err)
            ? PICTURE_TOO_LARGE
            : "Le logo n'a pas pu être envoyé. Réessayez.";
          console.error(err);
        },
      });
  }

  // Players --------------------------------------------------------------------

  crest(entry: TournamentPlayerDto): string {
    return 'assets/img/fifa/teams/' + entry.team.id + '.png';
  }

  removePlayer(playerId: number): void {
    if (this.removing !== null) {
      return;
    }
    this.removing = playerId;
    this.playersError = '';
    this.playersMessage = '';
    this.adminService
      .removeTournamentSubscription(this.tournamentId, playerId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          const entry = this.players.find((p) => p.player.id === playerId);
          this.removing = null;
          this.confirmRemove = null;
          this.playersMessage =
            (entry?.player.nickname ?? 'Le joueur') + ' a été retiré.';
          if (this.tournament) {
            this.tournament.players = this.players.filter(
              (p) => p.player.id !== playerId,
            );
          }
        },
        error: (err) => {
          this.removing = null;
          this.playersError = "Le joueur n'a pas pu être retiré. Réessayez.";
          console.error(err);
        },
      });
  }

  // Phases and deletion --------------------------------------------------------

  /** Phase 1 can only be generated once, before it has started. */
  get canStartPhase1(): boolean {
    return (
      !!this.tournament &&
      this.tournament.state < TournamentState.Qualifiers &&
      this.players.length >= 2 &&
      !this.doubleRoundUnsaved
    );
  }

  /** Generation reads the stored setting, not the form. */
  get doubleRoundUnsaved(): boolean {
    return (
      !!this.tournament &&
      this.form.controls.phaseOneDoubleRound.value !==
        this.tournament.phaseOneDoubleRound
    );
  }

  get phase1Games(): number {
    const n = this.players.length;
    const pairs = (n * (n - 1)) / 2;
    return this.tournament?.phaseOneDoubleRound ? pairs * 2 : pairs;
  }

  get beforePhase1(): boolean {
    return (
      !!this.tournament && this.tournament.state < TournamentState.Qualifiers
    );
  }

  ask(action: Confirm): void {
    this.confirming = action;
    this.actionError = '';
    this.actionMessage = '';
  }

  startPhase1(): void {
    this.run(
      this.adminService.goToPhase1(this.tournamentId),
      () => {
        this.actionMessage =
          'Phase 1 lancée : ' + this.phase1Games + ' matchs créés.';
        this.fetch();
      },
      "La phase 1 n'a pas pu être lancée. Vérifiez sur la page publique qu'aucun match n'a été créé avant de réessayer.",
    );
  }

  savePhase1Score(): void {
    this.run(
      this.adminService.savePhase1Score(this.tournamentId),
      () => {
        this.actionMessage = 'Points de la phase 1 figés.';
        this.fetch();
      },
      "Les points n'ont pas pu être figés. Réessayez.",
    );
  }

  deleteTournament(): void {
    this.run(
      this.adminService.deleteTournament(this.tournamentId),
      () => this.router.navigate(['/admin/fifa/tournaments']),
      "Le tournoi n'a pas pu être supprimé. Réessayez.",
    );
  }

  private run(
    request: Observable<unknown>,
    done: () => void,
    failure: string,
  ): void {
    if (this.running) {
      return;
    }
    this.running = true;
    this.actionError = '';
    this.actionMessage = '';
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.running = false;
        this.confirming = null;
        done();
      },
      error: (err) => {
        this.running = false;
        this.actionError = failure;
        console.error(err);
      },
    });
  }
}
