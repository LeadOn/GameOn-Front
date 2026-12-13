import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  OnInit,
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { Platform } from '../../../../shared/classes/common/Platform';
import { GameOnPlatformService } from '../../../../shared/services/common/gameon-platform.service';
import { badRequestReason } from '../../../../shared/utils/api-errors';
import { GameOnAdminService } from '../../../shared/services/gameon-admin.service';

type PageState = 'loading' | 'ready' | 'error' | 'missing';

/** /admin/general/platforms/edit/:id: rename a platform. */
@Component({
  selector: 'app-admin-platform-edit',
  templateUrl: './admin-platform-edit.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false,
})
export class AdminPlatformEditComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly platformService = inject(GameOnPlatformService);
  private readonly adminService = inject(GameOnAdminService);
  private readonly destroyRef = inject(DestroyRef);

  platformId = 0;
  state: PageState = 'loading';
  platform?: Platform;

  saving = false;
  saveError = '';
  saveMessage = '';

  readonly name = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.maxLength(50)],
  });

  ngOnInit(): void {
    this.route.paramMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        this.platformId = Number(params.get('id'));
        this.load();
      });
  }

  load(): void {
    if (!Number.isInteger(this.platformId) || this.platformId <= 0) {
      this.state = 'missing';
      return;
    }
    this.state = 'loading';
    this.saveError = '';
    this.saveMessage = '';
    this.platformService
      .getById(this.platformId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (platform) => {
          if (!platform) {
            this.state = 'missing';
            return;
          }
          this.platform = platform;
          this.name.reset(platform.name);
          this.state = 'ready';
        },
        error: (err: HttpErrorResponse) => {
          this.state =
            err.status === 404 || err.status === 400 ? 'missing' : 'error';
          console.error(err);
        },
      });
  }

  get nameInvalid(): boolean {
    return this.name.touched && this.name.invalid;
  }

  save(): void {
    this.name.markAsTouched();
    this.saveError = '';
    this.saveMessage = '';
    if (this.name.invalid || this.saving) {
      this.saveError = 'Le nom est obligatoire (50 caractères au plus).';
      return;
    }
    const platform: Platform = {
      id: this.platformId,
      name: this.name.value.trim(),
    };
    this.saving = true;
    this.adminService
      .updatePlatform(platform)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.saving = false;
          this.platform = platform;
          this.name.reset(platform.name);
          this.saveMessage = 'Plateforme renommée.';
        },
        error: (err) => {
          this.saving = false;
          const reason = badRequestReason(err);
          this.saveError = reason
            ? "La plateforme n'a pas été renommée : " + reason
            : "La plateforme n'a pas pu être renommée. Réessayez.";
          console.error(err);
        },
      });
  }
}
