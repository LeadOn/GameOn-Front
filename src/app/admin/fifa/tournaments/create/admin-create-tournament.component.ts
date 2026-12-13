import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { badRequestReason } from '../../../../shared/utils/api-errors';
import {
  TournamentState,
  tournamentStateLabel,
} from '../../../../shared/utils/tournaments';
import { TournamentBody } from '../../../shared/classes/TournamentBody';
import { GameOnAdminService } from '../../../shared/services/gameon-admin.service';

/** /admin/fifa/tournaments/create: the essentials, the rest on the editor. */
@Component({
  selector: 'app-admin-create-tournament-edit',
  templateUrl: './admin-create-tournament.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false,
})
export class AdminCreateTournamentComponent {
  private readonly adminService = inject(GameOnAdminService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly states = [TournamentState.Draft, TournamentState.Planned];
  readonly stateLabel = tournamentStateLabel;

  submitted = false;
  saving = false;
  saveError = '';

  readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(100)],
    }),
    state: new FormControl<number>(TournamentState.Draft, {
      nonNullable: true,
    }),
    plannedFrom: new FormControl('', {
      nonNullable: true,
      validators: Validators.required,
    }),
    plannedTo: new FormControl('', {
      nonNullable: true,
      validators: Validators.required,
    }),
    description: new FormControl('', {
      nonNullable: true,
      validators: Validators.maxLength(5000),
    }),
  });

  get rangeInvalid(): boolean {
    const { plannedFrom, plannedTo } = this.form.getRawValue();
    return !!plannedFrom && !!plannedTo && plannedFrom > plannedTo;
  }

  invalid(name: 'name' | 'plannedFrom' | 'plannedTo'): boolean {
    const control = this.form.controls[name];
    return (this.submitted || control.touched) && control.invalid;
  }

  get problems(): string[] {
    const list: string[] = [];
    const { name, plannedFrom, plannedTo, description } = this.form.controls;
    if (name.hasError('required') || !name.value.trim()) {
      list.push('Donnez un nom au tournoi.');
    } else if (name.hasError('maxlength')) {
      list.push('Le nom dépasse 100 caractères.');
    }
    if (plannedFrom.invalid || plannedTo.invalid) {
      list.push('Indiquez les dates de début et de fin.');
    } else if (this.rangeInvalid) {
      list.push('La date de fin précède la date de début.');
    }
    if (description.invalid) {
      list.push('La présentation dépasse 5 000 caractères.');
    }
    return list;
  }

  create(): void {
    this.submitted = true;
    this.saveError = '';
    if (this.saving || this.problems.length > 0) {
      return;
    }
    const value = this.form.getRawValue();
    const body: TournamentBody = {
      name: value.name.trim(),
      state: value.state,
      plannedFrom: value.plannedFrom,
      plannedTo: value.plannedTo,
    };
    if (value.description.trim()) {
      body.description = value.description.trim();
    }
    this.saving = true;
    this.adminService
      .createTournament(body)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (tournament) =>
          this.router.navigate(
            tournament?.id
              ? ['/admin/fifa/tournaments/edit', tournament.id]
              : ['/admin/fifa/tournaments'],
          ),
        error: (err) => {
          this.saving = false;
          const reason = badRequestReason(err);
          this.saveError = reason
            ? "Le tournoi n'a pas été créé : " + reason
            : "Le tournoi n'a pas pu être créé. Réessayez.";
          console.error(err);
        },
      });
  }
}
