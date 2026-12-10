import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  OnInit,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { faPlus } from '@fortawesome/free-solid-svg-icons';
import { environment } from '../../../../environments/environment';
import { Tournament } from '../../../shared/classes/fifa/Tournament';
import { GameOnTournamentService } from '../../../shared/services/fifa/gameon-tournament.service';
import { Load } from '../../../shared/utils/fifa-games';
import {
  TournamentState,
  tournamentStateClass,
  tournamentStateLabel,
} from '../../../shared/utils/tournaments';

/** /admin/fifa/tournaments: every tournament, the open ones first. */
@Component({
  selector: 'app-admin-tournaments',
  templateUrl: './admin-tournaments.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false,
})
export class AdminTournamentsComponent implements OnInit {
  private readonly tournamentService = inject(GameOnTournamentService);
  private readonly destroyRef = inject(DestroyRef);

  readonly plusIcon = faPlus;
  readonly skeletonRows = [1, 2, 3];
  readonly stateLabel = tournamentStateLabel;
  readonly stateClass = tournamentStateClass;

  state: Load = 'loading';
  open: Tournament[] = [];
  closed: Tournament[] = [];
  /** Tournaments whose logo failed to load show their initials instead. */
  readonly noLogo = new Set<number>();

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.state = 'loading';
    this.tournamentService
      .getAll()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (tournaments) => {
          const newestFirst = [...tournaments].sort(
            (a, b) =>
              new Date(b.plannedFrom).getTime() -
              new Date(a.plannedFrom).getTime(),
          );
          this.open = newestFirst.filter(
            (t) => t.state !== TournamentState.Closed,
          );
          this.closed = newestFirst.filter(
            (t) => t.state === TournamentState.Closed,
          );
          this.state = 'ready';
        },
        error: (err) => {
          this.state = 'error';
          console.error(err);
        },
      });
  }

  logo(tournament: Tournament): string {
    return (
      environment.gameOnApiUrl + '/fifa/tournament/' + tournament.id + '/logo'
    );
  }

  initials(name: string): string {
    return (
      name
        .replace(/[^\p{L}\p{N}]/gu, '')
        .slice(0, 3)
        .toUpperCase() || '?'
    );
  }
}
