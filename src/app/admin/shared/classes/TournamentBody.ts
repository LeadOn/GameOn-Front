/** POST / PATCH /fifa/tournament body (the API's TournamentDto). */
export interface TournamentBody {
  name: string;
  /** Leave it out when empty: the API then stores its own default text. */
  description?: string;
  state: number;
  /** yyyy-MM-dd */
  plannedFrom: string;
  /** yyyy-MM-dd */
  plannedTo: string;
  /** PATCH rewrites it as sent: send the loaded value back or the logo is lost. */
  logoUrl?: string | null;
  phase2ChallongeUrl?: string | null;
  winnerId?: number | null;
  winPoints?: number;
  drawPoints?: number;
  loosePoints?: number;
  rules?: string | null;
  featured?: boolean;
  phaseOneDoubleRound?: boolean;
}
