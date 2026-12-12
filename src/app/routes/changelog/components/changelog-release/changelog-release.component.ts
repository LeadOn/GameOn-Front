import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import {
  ChangelogRelease,
  groupEntries,
  renderChangelogMarkdown,
} from '../../../../shared/utils/changelog';

/** One release: version, date, title, then its entries by kind. */
@Component({
  selector: 'app-changelog-release',
  templateUrl: './changelog-release.component.html',
  // Every piece of state is a signal input or derived from one.
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: false,
})
export class ChangelogReleaseComponent {
  readonly release = input.required<ChangelogRelease>();
  /** Heading level of the version; the kinds sit one level below. */
  readonly level = input<2 | 3>(2);

  readonly groups = computed(() =>
    groupEntries(this.release().entries).map((group) => ({
      ...group,
      entries: group.entries.map((entry) => ({
        scope: entry.scope,
        html: renderChangelogMarkdown(entry.text),
      })),
    })),
  );
}
