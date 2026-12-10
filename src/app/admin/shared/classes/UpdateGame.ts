/** PATCH /fifa/fifagame body (the API's UpdateGameDto). */
export class UpdateGame {
  Id: number = 0;
  PlatformId: number = 0;
  /** null keeps the current club. */
  FifaTeam1: number | null = null;
  TeamScore1: number = 0;
  /** null keeps the current club. */
  FifaTeam2: number | null = null;
  TeamScore2: number = 0;
  /** Changing it makes the API date the game now. */
  isPlayed = false;
  tournamentId: number | null = null;
  phase: number | null = null;
}
