import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  OnInit,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, forkJoin, of } from 'rxjs';
import { Season } from '../../../shared/classes/fifa/Season';
import { GameOnSeasonService } from '../../../shared/services/fifa/gameon-season.service';
import { Load } from '../../../shared/utils/fifa-games';

/** /admin/general/seasons: the seasons, newest first. Read only. */
@Component({
  selector: 'app-admin-seasons',
  templateUrl: './admin-seasons.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false,
})
export class AdminSeasonsComponent implements OnInit {
  private readonly seasonService = inject(GameOnSeasonService);
  private readonly destroyRef = inject(DestroyRef);

  readonly skeletonRows = [1, 2, 3, 4];

  state: Load = 'loading';
  seasons: Season[] = [];
  currentId = 0;

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.state = 'loading';
    forkJoin({
      seasons: this.seasonService.getAll(),
      current: this.seasonService.getCurrent().pipe(catchError(() => of(null))),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ seasons, current }) => {
          this.seasons = [...seasons].sort((a, b) => b.id - a.id);
          this.currentId = current?.id ?? 0;
          this.state = 'ready';
        },
        error: (err) => {
          this.state = 'error';
          console.error(err);
        },
      });
  }
}
