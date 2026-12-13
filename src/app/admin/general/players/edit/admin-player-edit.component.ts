import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  OnInit,
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { environment } from '../../../../../environments/environment';
import { Player } from '../../../../shared/classes/common/Player';
import { GameOnPlayerService } from '../../../../shared/services/common/gameon-player.service';
import {
  badRequestReason,
  hasKeycloakId,
} from '../../../../shared/utils/api-errors';
import { GameOnAdminService } from '../../../shared/services/gameon-admin.service';

type PageState = 'loading' | 'ready' | 'error' | 'missing';

/** /admin/general/players/edit/:id: names, account link, archive. */
@Component({
  selector: 'app-admin-player-edit',
  templateUrl: './admin-player-edit.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false,
})
export class AdminPlayerEditComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly playerService = inject(GameOnPlayerService);
  private readonly adminService = inject(GameOnAdminService);
  private readonly destroyRef = inject(DestroyRef);

  readonly apiUrl = environment.gameOnApiUrl;

  playerId = 0;
  state: PageState = 'loading';
  player?: Player;

  saving = false;
  saveError = '';
  saveMessage = '';

  readonly form = new FormGroup({
    nickname: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(50)],
    }),
    fullName: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(100)],
    }),
    keycloakId: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(50)],
    }),
    archived: new FormControl(false, { nonNullable: true }),
  });

  ngOnInit(): void {
    this.route.paramMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        this.playerId = Number(params.get('id'));
        this.load();
      });
  }

  load(): void {
    if (!Number.isInteger(this.playerId) || this.playerId <= 0) {
      this.state = 'missing';
      return;
    }
    this.state = 'loading';
    this.saveError = '';
    this.saveMessage = '';
    this.playerService
      .get(this.playerId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (player) => {
          if (!player) {
            this.state = 'missing';
            return;
          }
          this.fill(player);
          this.state = 'ready';
        },
        error: (err: HttpErrorResponse) => {
          this.state =
            err.status === 404 || err.status === 400 ? 'missing' : 'error';
          console.error(err);
        },
      });
  }

  private fill(player: Player): void {
    this.player = player;
    this.form.reset({
      nickname: player.nickname,
      fullName: player.fullName,
      keycloakId: player.keycloakId ?? '',
      archived: player.archived === true,
    });
  }

  invalid(name: 'nickname' | 'fullName' | 'keycloakId'): boolean {
    const control = this.form.controls[name];
    return control.touched && control.invalid;
  }

  /** The account link is about to be cut: say so before saving. */
  get unlinking(): boolean {
    return (
      !!this.player?.keycloakId && !this.form.controls.keycloakId.value.trim()
    );
  }

  save(): void {
    this.form.markAllAsTouched();
    this.saveError = '';
    this.saveMessage = '';
    if (this.saving) {
      return;
    }
    // Read without an admin session, the player has no account id: saving
    // would send none and unlink the account.
    if (this.player && !hasKeycloakId(this.player)) {
      this.saveError =
        "Le compte de ce joueur n'a pas pu être lu, votre session a probablement expiré. Rechargez la page avant d'enregistrer.";
      return;
    }
    if (this.form.invalid) {
      this.saveError = 'Corrigez les champs en rouge.';
      return;
    }
    const value = this.form.getRawValue();
    this.saving = true;
    this.adminService
      .updatePlayer(
        this.playerId,
        value.fullName.trim(),
        value.nickname.trim(),
        value.keycloakId.trim() || null,
        value.archived,
      )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (player) => {
          this.saving = false;
          this.fill({ ...this.player!, ...player });
          this.saveMessage = 'Joueur enregistré.';
        },
        error: (err) => {
          this.saving = false;
          const reason = badRequestReason(err);
          this.saveError = reason
            ? "Le joueur n'a pas été enregistré : " + reason
            : "Le joueur n'a pas pu être enregistré. Réessayez.";
          console.error(err);
        },
      });
  }

  hasPicture(player: Player): boolean {
    return (
      !!player.profilePictureUrl && player.profilePictureUrl !== 'default.webp'
    );
  }

  initials(nickname: string): string {
    return nickname
      .replace(/[^\p{L}\p{N}]/gu, '')
      .slice(0, 3)
      .toUpperCase();
  }
}
