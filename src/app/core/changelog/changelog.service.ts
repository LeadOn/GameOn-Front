import { computed, Injectable, signal } from '@angular/core';
// Both files are bundled: the changelog can never announce a version that is
// not deployed, and no cache can split it from the code. A named import keeps
// the rest of package.json out of the bundle.
import changelogJson from '../../../../changelog.json';
import { version } from '../../../../package.json';
import {
  ChangelogRelease,
  deployedReleases,
  releasesToShow,
} from '../../shared/utils/changelog';

/** Last version whose "Quoi de neuf" the player closed. */
export const LAST_SEEN_VERSION_KEY = 'gameon.changelog.lastSeenVersion';

function readLastSeenVersion(): string | null {
  try {
    return localStorage.getItem(LAST_SEEN_VERSION_KEY);
  } catch {
    // Storage disabled: every load counts as a first visit.
    return null;
  }
}

/** The player changelog bundled with this build, and what this browser has seen of it. */
@Injectable({ providedIn: 'root' })
export class ChangelogService {
  /** Version of this build, from package.json. */
  readonly currentVersion: string = version;

  /** Every release up to this version, newest first. */
  readonly releases: ChangelogRelease[] = deployedReleases(
    changelogJson as ChangelogRelease[],
    this.currentVersion,
  );

  private readonly lastSeenVersion = signal(readLastSeenVersion());

  /** Releases the "Quoi de neuf" dialog has to show; empty once seen. */
  readonly unseenReleases = computed(() =>
    releasesToShow(this.releases, this.currentVersion, this.lastSeenVersion()),
  );

  readonly hasUnseen = computed(() => this.unseenReleases().length > 0);

  /** Records the current version as seen. */
  markSeen(): void {
    this.lastSeenVersion.set(this.currentVersion);
    try {
      localStorage.setItem(LAST_SEEN_VERSION_KEY, this.currentVersion);
    } catch (err) {
      console.error('[ChangelogService]', err);
    }
  }
}
