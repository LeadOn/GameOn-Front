import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  Output,
} from '@angular/core';
import { PlatformStatsDto } from '../../../../shared/classes/common/PlatformStatsDto';
import { GameResult, Load } from '../../../../shared/utils/fifa-games';

const RESULT_WORDS: Record<GameResult, string> = {
  V: 'victoire',
  N: 'nul',
  D: 'défaite',
};

/** The signed-in player's season record and recent form, in LED dots. */
@Component({
  selector: 'app-home-season',
  templateUrl: './home-season.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false,
})
export class HomeSeasonComponent {
  /** Current-season record (the API's default season). */
  @Input() stats?: PlatformStatsDto;
  @Input() statsState: Load = 'loading';
  /** Last results across all seasons, oldest first. */
  @Input() form: GameResult[] = [];
  @Input() formState: Load = 'loading';
  @Input() seasonName?: string;
  @Output() retry = new EventEmitter<void>();

  played(stats: PlatformStatsDto): number {
    return stats.wins + stats.draws + stats.losses;
  }

  /** "07": the scoreboard always shows two digits. */
  pad(value: number): string {
    return String(value).padStart(2, '0');
  }

  formLabel(): string {
    return (
      'Forme, du plus ancien au plus récent : ' +
      this.form.map((r) => RESULT_WORDS[r]).join(', ')
    );
  }
}
