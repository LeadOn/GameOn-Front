import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { AdminDashboard } from '../classes/AdminDashboard';
import { TournamentBody } from '../classes/TournamentBody';
import { UpdateGame } from '../classes/UpdateGame';
import { Tournament } from '../../../shared/classes/fifa/Tournament';
import { Player } from '../../../shared/classes/common/Player';
import { Platform } from '../../../shared/classes/common/Platform';

@Injectable({
  providedIn: 'root',
})
export class GameOnAdminService {
  constructor(private client: HttpClient) {}

  getDashboardStats(): Observable<AdminDashboard> {
    return this.client.get<AdminDashboard>(
      environment.gameOnApiUrl + '/admin/dashboard',
    );
  }

  updatePlatform(platform: Platform): Observable<Platform> {
    return this.client.patch<Platform>(
      environment.gameOnApiUrl + '/platform',
      platform,
    );
  }

  deleteGame(gameId: number): Observable<any> {
    return this.client.delete<any>(
      environment.gameOnApiUrl + '/fifa/fifagame/' + gameId,
    );
  }

  deleteTournament(tournamentId: number): Observable<any> {
    return this.client.delete<any>(
      environment.gameOnApiUrl + '/fifa/tournament/' + tournamentId,
    );
  }

  updateGame(game: UpdateGame): Observable<any> {
    return this.client.patch<any>(
      environment.gameOnApiUrl + '/fifa/fifagame',
      game,
    );
  }

  /**
   * Rewrites a player's names, Keycloak id and archived flag. The API stores
   * the Keycloak id as sent: null unlinks the account.
   */
  updatePlayer(
    id: number,
    fullName: string,
    nickname: string,
    keycloakId: string | null,
    archived: boolean,
  ): Observable<Player> {
    return this.client.patch<Player>(environment.gameOnApiUrl + '/player', {
      Id: id,
      FullName: fullName,
      Nickname: nickname,
      KeycloakId: keycloakId,
      Archived: archived,
    });
  }

  createTournament(body: TournamentBody): Observable<Tournament> {
    return this.client.post<Tournament>(
      environment.gameOnApiUrl + '/fifa/tournament',
      body,
    );
  }

  /** Rewrites every field as sent, logoUrl included. */
  updateTournament(id: number, body: TournamentBody): Observable<Tournament> {
    return this.client.patch<Tournament>(
      environment.gameOnApiUrl + '/fifa/tournament/' + id,
      body,
    );
  }

  /**
   * Creates one game per pair of players (both ways when phaseOneDoubleRound)
   * and moves the tournament to Qualifications. Not idempotent.
   */
  goToPhase1(tournamentId: number): Observable<any> {
    return this.client.post<any>(
      environment.gameOnApiUrl + '/fifa/tournament/' + tournamentId + '/phase1',
      null,
    );
  }

  savePhase1Score(tournamentId: number): Observable<any> {
    return this.client.post<any>(
      environment.gameOnApiUrl +
        '/fifa/tournament/' +
        tournamentId +
        '/phase1/score',
      null,
    );
  }

  removeTournamentSubscription(
    tournamentId: number,
    playerId: number,
  ): Observable<any> {
    return this.client.delete<any>(
      environment.gameOnApiUrl +
        '/fifa/tournament/' +
        tournamentId +
        '/player/' +
        playerId,
    );
  }

  updateTournamentLogo(tournamentId: number, file: File): Observable<unknown> {
    const formData = new FormData();
    formData.append('tournamentPicture', file);

    return this.client.post<any>(
      environment.gameOnApiUrl + '/fifa/tournament/' + tournamentId + '/logo',
      formData,
    );
  }
}
