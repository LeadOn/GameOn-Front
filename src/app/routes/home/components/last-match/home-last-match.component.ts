import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  Output,
} from '@angular/core';
import { faArrowRight, faPlay } from '@fortawesome/free-solid-svg-icons';
import { FifaGamePlayed } from '../../../../shared/classes/fifa/FifaGamePlayed';
import {
  crestSrc,
  gameContext,
  gameDate,
  isLoser,
  Load,
  teamLabel,
} from '../../../../shared/utils/fifa-games';

/** The crew's latest played game, scoreboard-sized. */
@Component({
  selector: 'app-home-last-match',
  templateUrl: './home-last-match.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false,
})
export class HomeLastMatchComponent {
  @Input() game?: FifaGamePlayed;
  @Input() state: Load = 'loading';
  @Output() retry = new EventEmitter<void>();

  readonly arrowIcon = faArrowRight;
  readonly playIcon = faPlay;

  readonly teamLabel = teamLabel;
  readonly crestSrc = crestSrc;
  readonly gameContext = gameContext;
  readonly gameDate = gameDate;
  readonly isLoser = isLoser;
}
