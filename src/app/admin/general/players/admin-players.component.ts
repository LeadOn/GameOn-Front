import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  OnInit,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { forkJoin } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { Player } from '../../../shared/classes/common/Player';
import { GameOnPlayerService } from '../../../shared/services/common/gameon-player.service';
import { Load } from '../../../shared/utils/fifa-games';

/** /admin/general/players: every player, active then archived. */
@Component({
  selector: 'app-admin-players',
  templateUrl: './admin-players.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false,
})
export class AdminPlayersComponent implements OnInit {
  private readonly playerService = inject(GameOnPlayerService);
  private readonly destroyRef = inject(DestroyRef);

  readonly apiUrl = environment.gameOnApiUrl;
  readonly skeletonRows = [1, 2, 3, 4, 5];

  state: Load = 'loading';
  active: Player[] = [];
  archived: Player[] = [];
  query = '';

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.state = 'loading';
    forkJoin({
      active: this.playerService.getAll(),
      archived: this.playerService.getAll(true),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ active, archived }) => {
          const byName = (a: Player, b: Player) =>
            a.nickname.localeCompare(b.nickname, 'fr', {
              sensitivity: 'base',
            });
          this.active = [...active].sort(byName);
          this.archived = [...archived].sort(byName);
          this.state = 'ready';
        },
        error: (err) => {
          this.state = 'error';
          console.error(err);
        },
      });
  }

  get groups(): { label: string; players: Player[] }[] {
    const q = this.query.trim().toLocaleLowerCase('fr');
    const match = (p: Player) =>
      !q ||
      p.nickname.toLocaleLowerCase('fr').includes(q) ||
      (p.fullName ?? '').toLocaleLowerCase('fr').includes(q) ||
      String(p.id) === q;
    return [
      { label: 'Actifs', players: this.active.filter(match) },
      { label: 'Archivés', players: this.archived.filter(match) },
    ];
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
