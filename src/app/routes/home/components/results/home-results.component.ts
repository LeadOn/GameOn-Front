import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  Output,
} from '@angular/core';
import { faArrowRight } from '@fortawesome/free-solid-svg-icons';
import { FifaGamePlayed } from '../../../../shared/classes/fifa/FifaGamePlayed';
import {
  crestSrc,
  gameContext,
  gameDate,
  isLoser,
  Load,
  teamLabel,
} from '../../home-games';

/** The crew's latest results, one scoreboard line each. */
@Component({
  selector: 'app-home-results',
  templateUrl: './home-results.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false,
})
export class HomeResultsComponent {
  @Input() games: FifaGamePlayed[] = [];
  @Input() state: Load = 'loading';
  @Output() retry = new EventEmitter<void>();

  readonly arrowIcon = faArrowRight;
  readonly skeletonRows = [1, 2, 3, 4, 5];

  readonly teamLabel = teamLabel;
  readonly crestSrc = crestSrc;
  readonly gameContext = gameContext;
  readonly gameDate = gameDate;
  readonly isLoser = isLoser;
}
