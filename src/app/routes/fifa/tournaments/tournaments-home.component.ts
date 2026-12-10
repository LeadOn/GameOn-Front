import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  OnInit,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { faTrophy } from '@fortawesome/free-solid-svg-icons';
import { catchError, forkJoin, of, Subscription } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { Player } from '../../../shared/classes/common/Player';
import { Tournament } from '../../../shared/classes/fifa/Tournament';
import { GameOnPlayerService } from '../../../shared/services/common/gameon-player.service';
import { GameOnTournamentService } from '../../../shared/services/fifa/gameon-tournament.service';
import { Load } from '../../../shared/utils/fifa-games';
import {
  TournamentState,
  tournamentStateClass,
  tournamentStateLabel,
} from '../../../shared/utils/tournaments';

/** /fifa/tournaments: the tournaments to come or running, then the closed ones. */
@Component({
  selector: 'app-tournaments-home',
  templateUrl: './tournaments-home.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false,
})
export class TournamentsHomeComponent implements OnInit {
  private readonly tournamentService = inject(GameOnTournamentService);
  private readonly playerService = inject(GameOnPlayerService);
  private readonly destroyRef = inject(DestroyRef);

  readonly apiUrl = environment.gameOnApiUrl;
  readonly trophyIcon = faTrophy;
  readonly skeletonRows = [1, 2, 3, 4];
  readonly stateLabel = tournamentStateLabel;
  readonly stateClass = tournamentStateClass;

  state: Load = 'loading';
  live: Tournament[] = [];
  closed: Tournament[] = [];
  private winners = new Map<number, Player>();
  private request?: Subscription;

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.request?.unsubscribe();
    this.state = 'loading';
    this.request = forkJoin({
      tournaments: this.tournamentService.getAll(),
      // Only for the winners' nicknames: the list works without them.
      players: this.playerService.getAll().pipe(catchError(() => of([]))),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ tournaments, players }) => {
          this.winners = new Map(players.map((p) => [p.id, p]));
          // Newest first, by start date.
          const sorted = [...tournaments].sort(
            (a, b) =>
              new Date(b.plannedFrom).getTime() -
              new Date(a.plannedFrom).getTime(),
          );
          // Drafts sit with the coming ones: they are being prepared.
          const done = (t: Tournament) => t.state === TournamentState.Closed;
          this.live = sorted.filter((t) => !done(t));
          this.closed = sorted.filter(done);
          this.state = 'ready';
        },
        error: (err) => {
          this.state = 'error';
          console.error(err);
        },
      });
  }

  winner(tournament: Tournament): Player | undefined {
    return tournament.winnerId != null
      ? this.winners.get(tournament.winnerId)
      : undefined;
  }

  logoSrc(tournament: Tournament): string {
    return this.apiUrl + '/fifa/tournament/' + tournament.id + '/logo';
  }
}
