import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  OnInit,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Platform } from '../../../shared/classes/common/Platform';
import { GameOnPlatformService } from '../../../shared/services/common/gameon-platform.service';
import { Load } from '../../../shared/utils/fifa-games';

/** /admin/general/platforms: where the crew plays. */
@Component({
  selector: 'app-admin-platforms',
  templateUrl: './admin-platforms.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false,
})
export class AdminPlatformsComponent implements OnInit {
  private readonly platformService = inject(GameOnPlatformService);
  private readonly destroyRef = inject(DestroyRef);

  readonly skeletonRows = [1, 2, 3, 4];

  state: Load = 'loading';
  platforms: Platform[] = [];

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.state = 'loading';
    this.platformService
      .getAll()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (platforms) => {
          this.platforms = platforms;
          this.state = 'ready';
        },
        error: (err) => {
          this.state = 'error';
          console.error(err);
        },
      });
  }
}
