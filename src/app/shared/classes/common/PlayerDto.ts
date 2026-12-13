import { Tournament } from '../fifa/Tournament';

export class PlayerDto {
  id: number = 0;
  /** Sent to admins only (null when never signed in), absent otherwise. */
  keycloakId?: string | null;
  /** Sent to signed-in users only, absent otherwise. */
  fullName?: string;
  nickname: string = '';
  profilePictureUrl: string = 'default.webp';
  createdOn: Date = new Date();
  archived: boolean = false;
  tournamentsWon?: Tournament[];
}
