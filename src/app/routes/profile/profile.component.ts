import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  OnDestroy,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { Clipboard } from '@angular/cdk/clipboard';
import { Store } from '@ngrx/store';
import { finalize, Observable, of, switchMap } from 'rxjs';
import {
  faArrowRight,
  faArrowRightFromBracket,
  faCamera,
  faCog,
  faKey,
  faMoon,
  faSun,
} from '@fortawesome/free-solid-svg-icons';
import Keycloak from 'keycloak-js';
import { environment } from '../../../environments/environment';
import { GameOnPlayerService } from '../../shared/services/common/gameon-player.service';
import {
  Theme,
  ThemeService,
} from '../../shared/services/common/theme.service';
import { Player } from '../../shared/classes/common/Player';
import { setPlayer } from '../../core/store/actions/player.actions';
import { clearStoredKeycloakTokens } from '../../core/keycloak/keycloak-offline-tokens';
import {
  badRequestReason,
  isPayloadTooLarge,
  PICTURE_MAX_BYTES,
  PICTURE_TOO_LARGE,
} from '../../shared/utils/api-errors';

/** Picture formats the API accepts, also used by the file picker. */
const PICTURE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];

/** The signed-in player's own page: identity, picture, theme, session. */
@Component({
  selector: 'app-profile-page',
  templateUrl: './profile.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false,
})
export class ProfilePageComponent implements OnDestroy {
  private readonly keycloak = inject(Keycloak);
  private readonly store = inject(Store<{ player: Player }>);
  private readonly playerService = inject(GameOnPlayerService);
  private readonly clipboard = inject(Clipboard);
  private readonly destroyRef = inject(DestroyRef);
  readonly themeService = inject(ThemeService);

  readonly player$: Observable<Player> = this.store.select('player');
  readonly apiUrl = environment.gameOnApiUrl;
  readonly isAdmin = this.keycloak.hasRealmRole('gameon_admin');
  readonly acceptedTypes = PICTURE_TYPES.join(',');

  readonly arrowIcon = faArrowRight;
  readonly logoutIcon = faArrowRightFromBracket;
  readonly cameraIcon = faCamera;
  readonly adminIcon = faCog;
  readonly keyIcon = faKey;

  readonly themeOptions = [
    { value: 'dark' as Theme, label: 'Sombre', icon: faMoon },
    { value: 'light' as Theme, label: 'Clair', icon: faSun },
  ];

  readonly form = new FormGroup({
    nickname: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(50)],
    }),
    fullName: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(100)],
    }),
  });

  /** Picture picked in the file input, not sent yet. */
  pictureFile?: File;
  /** Object URL previewing `pictureFile`, revoked when replaced. */
  picturePreview?: string;
  pictureError = '';

  saving = false;
  saveMessage = '';
  saveError = '';
  tokenCopied = false;

  /** Appended to the picture URL after an upload so this page shows it. */
  pictureVersion = 0;

  constructor() {
    this.player$.pipe(takeUntilDestroyed()).subscribe((player) => {
      this.form.reset({
        nickname: player.nickname,
        fullName: player.fullName,
      });
    });
  }

  ngOnDestroy(): void {
    this.clearPreview();
  }

  hasPicture(player: Player): boolean {
    return (
      !!player.profilePictureUrl && player.profilePictureUrl !== 'default.webp'
    );
  }

  pictureUrl(player: Player): string {
    const url = this.apiUrl + '/player/' + player.id + '/pp';
    return this.pictureVersion ? url + '?v=' + this.pictureVersion : url;
  }

  /** Up to three letters standing in for a missing picture. */
  initials(nickname: string): string {
    return nickname
      .replace(/[^\p{L}\p{N}]/gu, '')
      .slice(0, 3)
      .toUpperCase();
  }

  get canSave(): boolean {
    return (
      !this.saving &&
      this.form.valid &&
      (this.form.dirty || this.pictureFile != null)
    );
  }

  onPictureSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    this.pictureError = '';
    this.saveMessage = '';

    if (file == null) {
      return;
    }

    if (!PICTURE_TYPES.includes(file.type)) {
      this.pictureError =
        'Format refusé : choisissez un PNG, JPG, WebP ou GIF.';
      input.value = '';
      return;
    }

    if (file.size > PICTURE_MAX_BYTES) {
      this.pictureError =
        PICTURE_TOO_LARGE + ' Choisissez une image plus légère.';
      input.value = '';
      return;
    }

    this.clearPreview();
    this.pictureFile = file;
    this.picturePreview = URL.createObjectURL(file);
  }

  cancelPicture(input: HTMLInputElement): void {
    input.value = '';
    this.clearPreview();
  }

  save(pictureInput: HTMLInputElement): void {
    if (!this.canSave) {
      this.form.markAllAsTouched();
      return;
    }

    this.saving = true;
    this.saveMessage = '';
    this.saveError = '';

    const file = this.pictureFile;
    const { nickname, fullName } = this.form.getRawValue();
    let failedStep: 'picture' | 'profile' = file ? 'picture' : 'profile';
    const picture$: Observable<unknown> = file
      ? this.playerService.updateProfilePicture(file)
      : of(null);

    // The picture goes first: if it fails, the names are not saved either,
    // so the player can retry the whole form.
    picture$
      .pipe(
        switchMap(() => {
          failedStep = 'profile';
          return this.playerService.update(fullName, nickname);
        }),
        finalize(() => (this.saving = false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (player) => {
          if (file) {
            this.pictureVersion = Date.now();
            pictureInput.value = '';
            this.clearPreview();
          }
          this.store.dispatch(setPlayer({ player }));
          this.saveMessage = file
            ? 'Profil enregistré. La nouvelle photo apparaîtra partout au prochain chargement.'
            : 'Profil enregistré.';
        },
        error: (err) => {
          this.saveError = this.saveFailure(failedStep, err);
          console.error(err);
        },
      });
  }

  /** A refused input says why; anything else invites a retry. */
  private saveFailure(step: 'picture' | 'profile', err: unknown): string {
    if (step === 'picture') {
      return isPayloadTooLarge(err)
        ? PICTURE_TOO_LARGE + " Rien n'a été enregistré."
        : "La photo n'a pas pu être envoyée, rien n'a été enregistré. Essayez une image plus légère ou réessayez.";
    }
    const reason = badRequestReason(err);
    return reason
      ? "Le profil n'a pas été enregistré : " + reason
      : "Le profil n'a pas pu être enregistré. Réessayez dans un instant.";
  }

  setTheme(theme: Theme): void {
    this.themeService.setTheme(theme);
  }

  /** Reads the token at click time: the one from page load may be stale. */
  copyToken(): void {
    this.tokenCopied = this.clipboard.copy(this.keycloak.token ?? '');
    if (this.tokenCopied) {
      setTimeout(() => (this.tokenCopied = false), 2000);
    }
  }

  logout(): void {
    // Without this, the tokens kept for offline sessions would sign the
    // player back in on the next visit.
    clearStoredKeycloakTokens();
    // keycloak-js builds the end-session URL from its own config and sends
    // id_token_hint and post_logout_redirect_uri, so Keycloak signs the player
    // out without a confirmation page and sends them back to the site.
    this.keycloak
      .logout({ redirectUri: window.location.origin })
      .catch((err) => console.error(err));
  }

  private clearPreview(): void {
    if (this.picturePreview) {
      URL.revokeObjectURL(this.picturePreview);
    }
    this.picturePreview = undefined;
    this.pictureFile = undefined;
  }
}
