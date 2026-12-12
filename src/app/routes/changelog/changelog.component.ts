import {
  ChangeDetectionStrategy,
  Component,
  inject,
  OnInit,
} from '@angular/core';
import { ChangelogService } from '../../core/changelog/changelog.service';

/** /changelog: every release of the player changelog, newest first. */
@Component({
  selector: 'app-changelog-page',
  templateUrl: './changelog.component.html',
  // The releases are bundled constants: nothing changes after the first render.
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: false,
})
export class ChangelogPageComponent implements OnInit {
  private readonly changelog = inject(ChangelogService);

  readonly releases = this.changelog.releases;

  ngOnInit(): void {
    // Reading the whole history covers the "Quoi de neuf" of this version.
    this.changelog.markSeen();
  }
}
