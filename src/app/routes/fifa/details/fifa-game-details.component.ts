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
import {
  faArrowLeft,
  faArrowUpRightFromSquare,
  faPlus,
} from '@fortawesome/free-solid-svg-icons';
import { Store } from '@ngrx/store';
import Keycloak from 'keycloak-js';
import { Subscription } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { CreateHighlightDto } from '../../../shared/classes/common/CreateHighlightDto';
import { Player } from '../../../shared/classes/common/Player';
import { FifaGamePlayed } from '../../../shared/classes/fifa/FifaGamePlayed';
import { FifaTeamDto } from '../../../shared/classes/fifa/FifaTeamDto';
import { GameOnHighlightService } from '../../../shared/services/common/gameon-highlight.service';
import { GameOnGameService } from '../../../shared/services/fifa/gameon-game.service';
import { badRequestReason } from '../../../shared/utils/api-errors';
import {
  crestSrc,
  gameContext,
  gameDate,
  isLoser,
  teamLabel,
} from '../../../shared/utils/fifa-games';

type PageState = 'loading' | 'ready' | 'error' | 'missing';

const scoreValidators = [
  Validators.required,
  Validators.min(0),
  Validators.max(99),
  Validators.pattern(/^\d+$/),
];

/** /fifa/details/:id: one game, its teams, its highlights. */
@Component({
  selector: 'app-fifa-game-details',
  templateUrl: './fifa-game-details.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false,
})
export class FifaGameDetailsComponent implements OnInit {
  private readonly keycloak = inject(Keycloak);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly gameService = inject(GameOnGameService);
  private readonly highlightService = inject(GameOnHighlightService);
  private readonly store = inject<Store<{ player: Player }>>(Store);
  private readonly destroyRef = inject(DestroyRef);

  readonly apiUrl = environment.gameOnApiUrl;
  readonly backIcon = faArrowLeft;
  readonly externalIcon = faArrowUpRightFromSquare;
  readonly plusIcon = faPlus;

  readonly teamLabel = teamLabel;
  heroNameClass(team: FifaTeamDto): string {
    return team.players.length > 2
      ? 'text-base sm:text-lg lg:text-xl'
      : 'text-lg sm:text-2xl lg:text-3xl';
  }

  readonly crestSrc = crestSrc;
  readonly gameContext = gameContext;
  readonly gameDate = gameDate;
  readonly isLoser = isLoser;

  readonly isLoggedIn = this.keycloak.authenticated === true;
  readonly isAdmin =
    this.isLoggedIn && this.keycloak.hasRealmRole('gameon_admin');

  gameId = 0;
  game: FifaGamePlayed | null = null;
  state: PageState = 'loading';
  private playerId = 0;
  private gameRequest?: Subscription;

  // Score declaration: fill, then confirm on the page (no confirm()).
  readonly scoreForm = new FormGroup({
    team1: new FormControl<number | null>(null, scoreValidators),
    team2: new FormControl<number | null>(null, scoreValidators),
  });
  scoreConfirming = false;
  scoreSaving = false;
  scoreError = '';

  // Highlights
  readonly highlightForm = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(50)],
    }),
    description: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(500)],
    }),
    externalUrl: new FormControl('', {
      nonNullable: true,
      validators: [
        Validators.maxLength(300),
        Validators.pattern(/^https?:\/\/\S+$/i),
      ],
    }),
  });
  highlightFormOpen = false;
  highlightSaving = false;
  highlightError = '';
  highlightMessage = '';

  // Admin deletion: confirm on the page.
  deleteConfirming = false;
  deleting = false;
  deleteError = '';

  ngOnInit(): void {
    // The layout's ticker links from one match sheet to another: follow the param.
    this.route.paramMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        this.gameId = Number(params.get('id'));
        this.resetForms();
        this.loadGame();
      });

    this.store
      .select('player')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((player) => (this.playerId = player?.id ?? 0));
  }

  /** A signed-in player of this unplayed game may declare its score. */
  get canDeclareScore(): boolean {
    const game = this.game;
    if (!game || game.isPlayed || !this.isLoggedIn || this.playerId <= 0) {
      return false;
    }
    return [...game.team1.players, ...game.team2.players].some(
      (p) => p.id === this.playerId,
    );
  }

  loadGame(): void {
    if (!Number.isInteger(this.gameId) || this.gameId <= 0) {
      this.state = 'missing';
      return;
    }
    this.gameRequest?.unsubscribe();
    this.state = 'loading';
    this.gameRequest = this.gameService
      .getById(this.gameId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (game) => {
          if (!game) {
            this.state = 'missing';
            return;
          }
          this.game = game;
          this.state = 'ready';
        },
        error: (err: HttpErrorResponse) => {
          this.state =
            err.status === 404 || err.status === 400 ? 'missing' : 'error';
          console.error(err);
        },
      });
  }

  // Score declaration -------------------------------------------------------

  askScoreConfirmation(): void {
    this.scoreError = '';
    if (this.scoreForm.invalid) {
      this.scoreForm.markAllAsTouched();
      this.scoreError = 'Entrez deux scores entre 0 et 99.';
      return;
    }
    this.scoreConfirming = true;
  }

  cancelScore(): void {
    this.scoreConfirming = false;
  }

  declareScore(): void {
    const { team1, team2 } = this.scoreForm.getRawValue();
    if (team1 == null || team2 == null || this.scoreSaving) {
      return;
    }
    this.scoreSaving = true;
    this.scoreError = '';
    this.gameService
      .declareScore(this.gameId, Number(team1), Number(team2))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.scoreSaving = false;
          this.scoreConfirming = false;
          this.scoreForm.reset();
          this.loadGame();
        },
        error: (err) => {
          this.scoreSaving = false;
          this.scoreConfirming = false;
          this.scoreError = "Le score n'a pas pu être déclaré. Réessayez.";
          console.error(err);
        },
      });
  }

  // Highlights --------------------------------------------------------------

  toggleHighlightForm(): void {
    this.highlightFormOpen = !this.highlightFormOpen;
    this.highlightError = '';
    this.highlightMessage = '';
  }

  createHighlight(): void {
    if (this.highlightSaving) {
      return;
    }
    if (this.highlightForm.invalid) {
      this.highlightForm.markAllAsTouched();
      return;
    }
    const value = this.highlightForm.getRawValue();
    const dto = new CreateHighlightDto();
    dto.name = value.name.trim();
    dto.description = value.description.trim();
    dto.externalUrl = value.externalUrl.trim();
    dto.fifaGameId = this.gameId;

    this.highlightSaving = true;
    this.highlightError = '';
    this.highlightService
      .create(dto)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.highlightSaving = false;
          this.highlightFormOpen = false;
          this.highlightForm.reset();
          this.highlightMessage = 'Temps fort ajouté.';
          this.loadGame();
        },
        error: (err) => {
          this.highlightSaving = false;
          const reason = badRequestReason(err);
          this.highlightError = reason
            ? "Le temps fort n'a pas été ajouté : " + reason
            : "Le temps fort n'a pas pu être ajouté. Réessayez.";
          console.error(err);
        },
      });
  }

  /** Only http(s) links are shown as links. */
  safeLink(url?: string | null): string | null {
    return url && /^https?:\/\//i.test(url) ? url : null;
  }

  linkHost(url: string): string {
    try {
      return new URL(url).hostname.replace(/^www\./, '');
    } catch {
      return 'Lien externe';
    }
  }

  // Admin -------------------------------------------------------------------

  deleteGame(): void {
    if (!this.isAdmin || this.deleting) {
      return;
    }
    this.deleting = true;
    this.deleteError = '';
    this.gameService
      .deleteGame(this.gameId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => this.router.navigate(['/fifa']),
        error: (err) => {
          this.deleting = false;
          this.deleteConfirming = false;
          this.deleteError = "Le match n'a pas pu être supprimé.";
          console.error(err);
        },
      });
  }

  // Helpers -----------------------------------------------------------------

  /** "Victoire" / "Défaite" / "Nul" for a team, for screen readers and the badge. */
  outcome(team: FifaTeamDto): string {
    const game = this.game;
    if (!game || !game.isPlayed) return '';
    const other = team === game.team1 ? game.team2 : game.team1;
    if (team.score > other.score) return 'Victoire';
    if (team.score < other.score) return 'Défaite';
    return 'Nul';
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

  private resetForms(): void {
    this.game = null;
    this.scoreForm.reset();
    this.scoreConfirming = false;
    this.scoreError = '';
    this.highlightForm.reset();
    this.highlightFormOpen = false;
    this.highlightError = '';
    this.highlightMessage = '';
    this.deleteConfirming = false;
    this.deleteError = '';
  }
}
