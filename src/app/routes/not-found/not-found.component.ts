import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router } from '@angular/router';

/**
 * Rendered by the root `**` route for any address no route matches,
 * including unknown paths under the lazy `fifa` and `admin` areas (the
 * router falls back to the root wildcard when their children do not match).
 */
@Component({
  selector: 'app-not-found',
  templateUrl: './not-found.component.html',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.Eager,
})
export class NotFoundComponent {
  private readonly router = inject(Router);

  /** The address asked for, without its query string or fragment. */
  readonly path = this.router.url.split(/[?#]/)[0];
}
