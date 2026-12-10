import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  Output,
} from '@angular/core';
import { FifaGamePlayed } from '../../../../shared/classes/fifa/FifaGamePlayed';
import {
  crestSrc,
  gameContext,
  Load,
  teamLabel,
} from '../../../../shared/utils/fifa-games';

/** The signed-in player's planned games, each with its score to declare. */
@Component({
  selector: 'app-home-to-play',
  templateUrl: './home-to-play.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false,
})
export class HomeToPlayComponent {
  @Input() games: FifaGamePlayed[] = [];
  @Input() state: Load = 'loading';
  @Output() retry = new EventEmitter<void>();

  readonly teamLabel = teamLabel;
  readonly crestSrc = crestSrc;
  readonly gameContext = gameContext;
}
