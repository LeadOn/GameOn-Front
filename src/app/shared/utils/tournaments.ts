/** Tournament states, as the API numbers them. */
export enum TournamentState {
  Draft = 0,
  Planned = 1,
  Qualifiers = 2,
  Running = 3,
  Closed = 4,
}

const STATE_LABELS: Record<number, string> = {
  [TournamentState.Draft]: 'Brouillon',
  [TournamentState.Planned]: 'Planifié',
  [TournamentState.Qualifiers]: 'Qualifications',
  [TournamentState.Running]: 'En cours',
  [TournamentState.Closed]: 'Clôturé',
};

/** "Qualifications", "Clôturé"… */
export function tournamentStateLabel(state: number): string {
  return STATE_LABELS[state] ?? 'Inconnu';
}

/** Lit (team1) while it is being played, dim once closed or still a draft. */
export function tournamentStateClass(state: number): string {
  switch (state) {
    case TournamentState.Qualifiers:
    case TournamentState.Running:
      return 'text-team1';
    case TournamentState.Planned:
      return 'text-boardInk';
    default:
      return 'text-boardInk3';
  }
}
