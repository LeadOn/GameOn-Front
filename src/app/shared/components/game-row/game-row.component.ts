import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { formatDate } from '@angular/common';
import { FifaGamePlayed } from '../../classes/fifa/FifaGamePlayed';
import {
  crestSrc,
  gameContext,
  gameDate,
  isLoser,
  teamLabel,
} from '../../utils/fifa-games';

/**
 * One game on a scoreboard line, linking to its match sheet (or `link`). Lives in a
 * `<ul class="divide-y">`: the host is the `<li>`'s content.
 */
@Component({
  selector: 'app-game-row',
  templateUrl: './game-row.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false,
  host: { class: 'block' },
})
export class GameRowComponent {
  @Input({ required: true }) game!: FifaGamePlayed;
  /** `day` shows the date (a mixed list), `time` the hour (a list grouped by day). */
  @Input() when: 'day' | 'time' = 'day';
  /** Where the row leads; the match sheet unless told otherwise (the admin edits). */
  @Input() link?: (string | number)[];
  /** Read before the label, e.g. "Modifier" when the row opens an editor. */
  @Input() action?: string;

  route(): (string | number)[] {
    return this.link ?? ['/fifa/details', this.game.id];
  }

  readonly teamLabel = teamLabel;
  readonly crestSrc = crestSrc;
  readonly gameContext = gameContext;
  readonly isLoser = isLoser;

  whenLabel(): string {
    return this.when === 'time'
      ? formatDate(this.game.playedOn, 'HH:mm', 'fr')
      : gameDate(this.game.playedOn, false);
  }

  ariaLabel(): string {
    const g = this.game;
    const score = g.isPlayed
      ? g.team1.score + ' à ' + g.team2.score
      : 'contre, à jouer,';
    return (
      (this.action ? this.action + ' : ' : '') +
      teamLabel(g.team1) +
      ' ' +
      score +
      ' ' +
      teamLabel(g.team2) +
      ', ' +
      gameDate(g.playedOn)
    );
  }
}
