import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  viewChild,
} from '@angular/core';
import { ChangelogService } from '../../../../core/changelog/changelog.service';

/**
 * "Quoi de neuf": opens once on the first load of a new version, with the
 * releases the player has not seen. A native modal <dialog> makes the rest of
 * the page inert (the focus stays inside) and closes on Escape; closing it, by
 * any means, records the version as seen.
 */
@Component({
  selector: 'app-whats-new-dialog',
  templateUrl: './whats-new-dialog.component.html',
  // The releases are read once at load and never change afterwards.
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: false,
})
export class WhatsNewDialogComponent implements AfterViewInit {
  private readonly changelog = inject(ChangelogService);
  private readonly dialog =
    viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  /**
   * Taken at load: closing marks them seen, and the content must not vanish
   * while the dialog closes.
   */
  readonly releases = this.changelog.unseenReleases();

  private previousFocus: Element | null = null;

  ngAfterViewInit(): void {
    if (this.releases.length === 0) {
      return;
    }
    // Landing on the history itself: it already shows all of it.
    if (/^\/changelog(\/|$)/.test(window.location.pathname)) {
      this.changelog.markSeen();
      return;
    }
    this.previousFocus = document.activeElement;
    this.dialog().nativeElement.showModal();
  }

  close(): void {
    this.dialog().nativeElement.close();
  }

  /** Fired by every way of closing: the buttons, Escape, a click outside. */
  onClosed(): void {
    this.changelog.markSeen();
    if (
      this.previousFocus instanceof HTMLElement &&
      this.previousFocus.isConnected
    ) {
      this.previousFocus.focus();
    }
  }

  /** The panel fills the <dialog>: a click on the element itself hit the backdrop. */
  onClick(event: MouseEvent): void {
    if (event.target === this.dialog().nativeElement) {
      this.close();
    }
  }
}
