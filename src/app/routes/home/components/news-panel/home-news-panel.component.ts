import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  Output,
} from '@angular/core';
import {
  faArrowRight,
  faMinus,
  faPlus,
  faRotate,
} from '@fortawesome/free-solid-svg-icons';
import { Changelog } from '../../../../shared/classes/common/Changelog';
import { Load } from '../../../../shared/utils/fifa-games';

/** The latest published release note. */
@Component({
  selector: 'app-home-news-panel',
  templateUrl: './home-news-panel.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false,
})
export class HomeNewsPanelComponent {
  @Input() changelog?: Changelog;
  @Input() state: Load = 'loading';
  @Output() retry = new EventEmitter<void>();

  readonly arrowIcon = faArrowRight;
  readonly newIcon = faPlus;
  readonly updatedIcon = faRotate;
  readonly removedIcon = faMinus;
}
