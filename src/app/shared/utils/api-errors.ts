import { HttpErrorResponse } from '@angular/common/http';

/** Largest picture the API stores (profile picture, tournament logo). */
export const PICTURE_MAX_BYTES = 5 * 1024 * 1024;

/** Shown when a picture is over `PICTURE_MAX_BYTES`, before or after sending. */
export const PICTURE_TOO_LARGE = "L'image dépasse 5 Mo.";

/**
 * The API's field names (`TextField` in the API), named for a French sentence
 * that starts lower case, after a colon.
 */
const FIELD_LABELS: Record<string, string> = {
  nickname: 'le pseudo',
  fullName: 'le nom complet',
  keycloakId: "l'identifiant Keycloak",
  name: 'le nom',
  description: 'la description',
  externalUrl: 'le lien',
  logoUrl: "l'adresse du logo",
  phase2ChallongeUrl: 'le lien Challonge de la phase 2',
  rules: 'le règlement',
};

const TOO_LONG = /^(\w+) is longer than (\d+) characters\.$/;
const REQUIRED = /^(\w+) is required\.$/;

/**
 * Why the API refused an input, in French (`le pseudo dépasse 50
 * caractères.`), or null for any other error. The API answers a 400 with a
 * plain English sentence (`nickname is longer than 50 characters.`,
 * `nickname is required.`): only those two shapes, on a known field, are
 * translated; any other sentence is never shown to players, the caller keeps
 * its own message.
 */
export function badRequestReason(err: unknown): string | null {
  if (!(err instanceof HttpErrorResponse) || err.status !== 400) {
    return null;
  }
  const body: unknown = err.error;
  if (typeof body !== 'string') {
    return null;
  }
  const reason = body.trim();
  const tooLong = TOO_LONG.exec(reason);
  const tooLongLabel = tooLong?.[1] ? FIELD_LABELS[tooLong[1]] : undefined;
  if (tooLong && tooLongLabel) {
    return `${tooLongLabel} dépasse ${tooLong[2]} caractères.`;
  }
  const required = REQUIRED.exec(reason);
  const requiredLabel = required?.[1] ? FIELD_LABELS[required[1]] : undefined;
  return requiredLabel ? `${requiredLabel} est obligatoire.` : null;
}

/** The API (or a proxy in front of it) refused the upload as too large. */
export function isPayloadTooLarge(err: unknown): boolean {
  return err instanceof HttpErrorResponse && err.status === 413;
}

/**
 * The API writes `keycloakId` for admin tokens only, `null` included: a
 * player read without it (session expired, token not sent) has no such
 * property at all, and saving it would send `null` and unlink the account.
 */
export function hasKeycloakId(player: object): boolean {
  return 'keycloakId' in player;
}
