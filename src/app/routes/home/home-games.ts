import { formatDate } from '@angular/common';
import { FifaGamePlayed } from '../../shared/classes/fifa/FifaGamePlayed';
import { FifaTeamDto } from '../../shared/classes/fifa/FifaTeamDto';

/** Per-request state: each panel shows its own skeleton or error. */
export type Load = 'loading' | 'ready' | 'error';

/** A game seen from one player: victoire, nul, défaite. */
export type GameResult = 'V' | 'N' | 'D';

/** "Zek0z" or "Zek0z / PH" for a 2v2 team. */
export function teamLabel(team: FifaTeamDto): string {
  return team.players.map((p) => p.nickname).join(' / ') || '?';
}

/** Club crest shipped in public/assets (≈870 clubs). */
export function crestSrc(team: FifaTeamDto): string {
  return 'assets/img/fifa/teams/' + team.fifaTeamId + '.png';
}

/** True when `team` won the game (a draw has no winner). */
export function isWinner(game: FifaGamePlayed, team: FifaTeamDto): boolean {
  const other = team === game.team1 ? game.team2 : game.team1;
  return team.score > other.score;
}

/** True when `team` lost the game, to dim its score. */
export function isLoser(game: FifaGamePlayed, team: FifaTeamDto): boolean {
  const other = team === game.team1 ? game.team2 : game.team1;
  return team.score < other.score;
}

export function resultFor(game: FifaGamePlayed, playerId: number): GameResult {
  const onTeam1 = game.team1.players.some((p) => p.id === playerId);
  const mine = onTeam1 ? game.team1.score : game.team2.score;
  const theirs = onTeam1 ? game.team2.score : game.team1.score;
  if (mine > theirs) return 'V';
  if (mine < theirs) return 'D';
  return 'N';
}

/** "Tournoi · phase 2" or "Amical". */
export function gameContext(game: FifaGamePlayed): string {
  if (game.tournamentId == null) {
    return 'Amical';
  }
  return game.phase ? 'Tournoi · phase ' + game.phase : 'Tournoi';
}

/** "mar. 4 nov. · 21:40", with the year when it is not this one. */
export function gameDate(value: Date | string, withTime = true): string {
  const date = new Date(value);
  const sameYear = date.getFullYear() === new Date().getFullYear();
  const day = formatDate(date, sameYear ? 'EEE d MMM' : 'd MMM y', 'fr');
  return withTime ? day + ' · ' + formatDate(date, 'HH:mm', 'fr') : day;
}
