import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  OnInit,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { faArrowUpRightFromSquare } from '@fortawesome/free-solid-svg-icons';
import { Highlight } from '../../../shared/classes/common/Highlight';
import { GameOnHighlightService } from '../../../shared/services/common/gameon-highlight.service';
import { Load } from '../../../shared/utils/fifa-games';

/** /admin/fifa/highlights: every highlight, newest first. Read only. */
@Component({
  selector: 'app-admin-highlights',
  templateUrl: './admin-highlights.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false,
})
export class AdminHighlightsComponent implements OnInit {
  private readonly highlightService = inject(GameOnHighlightService);
  private readonly destroyRef = inject(DestroyRef);

  readonly externalIcon = faArrowUpRightFromSquare;
  readonly skeletonRows = [1, 2, 3];

  state: Load = 'loading';
  highlights: Highlight[] = [];

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.state = 'loading';
    this.highlightService
      .getAll()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (highlights) => {
          this.highlights = [...highlights].sort((a, b) => b.id - a.id);
          this.state = 'ready';
        },
        error: (err) => {
          this.state = 'error';
          console.error(err);
        },
      });
  }

  /** Only http(s) links are rendered, as on the match sheet. */
  safeUrl(url?: string): string | null {
    const value = url?.trim() ?? '';
    return /^https?:\/\//i.test(value) ? value : null;
  }

  host(url: string): string {
    try {
      return new URL(url).hostname.replace(/^www\./, '');
    } catch {
      return url;
    }
  }
}
