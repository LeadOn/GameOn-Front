import {
  ChangeDetectionStrategy,
  Component,
  Input,
  OnChanges,
} from '@angular/core';
import { faArrowRight } from '@fortawesome/free-solid-svg-icons';
import { Tournament } from '../../../../shared/classes/fifa/Tournament';
import { TournamentPlayerDto } from '../../../../shared/classes/fifa/TournamentPlayerDto';

/** Rows shown before "Tout". */
const SHOWN_ROWS = 6;
/** Width of the points bar, in dots. */
const BAR_DOTS = 16;

interface StandingRow {
  entry: TournamentPlayerDto;
  rank: number;
  /** One boolean per dot of the points bar: lit or not. */
  dots: boolean[];
}

/** Standings of the first featured tournament, points drawn as dots. */
@Component({
  selector: 'app-home-standings',
  templateUrl: './home-standings.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false,
})
export class HomeStandingsComponent implements OnChanges {
  @Input({ required: true }) tournament!: Tournament;
  /** Highlights the signed-in player's row; 0 when signed out. */
  @Input() playerId = 0;

  readonly arrowIcon = faArrowRight;
  rows: StandingRow[] = [];

  ngOnChanges(): void {
    const sorted = [...this.tournament.players].sort(
      (a, b) =>
        b.score - a.score || b.stats.goalDifference - a.stats.goalDifference,
    );
    const best = Math.max(1, ...sorted.map((p) => p.score));

    this.rows = sorted.slice(0, SHOWN_ROWS).map((entry, i) => {
      const lit = Math.round((Math.max(0, entry.score) / best) * BAR_DOTS);
      return {
        entry,
        rank: i + 1,
        dots: Array.from({ length: BAR_DOTS }, (_, d) => d < lit),
      };
    });
  }
}
