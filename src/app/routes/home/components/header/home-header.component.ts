import {
  ChangeDetectionStrategy,
  Component,
  inject,
  Input,
} from '@angular/core';
import { Store } from '@ngrx/store';
import { Observable } from 'rxjs';
import { Player } from '../../../../shared/classes/common/Player';
import { Season } from '../../../../shared/classes/fifa/Season';

/** Greeting and the current season, above the last match. */
@Component({
  selector: 'app-home-header',
  templateUrl: './home-header.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false,
})
export class HomeHeaderComponent {
  @Input() season?: Season;
  @Input() isLoggedIn = false;

  readonly player$: Observable<Player> = inject(
    Store<{ player: Player }>,
  ).select('player');

  readonly today = new Date();
}
