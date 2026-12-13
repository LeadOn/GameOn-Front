import { HttpErrorResponse } from '@angular/common/http';
import {
  badRequestReason,
  hasKeycloakId,
  isPayloadTooLarge,
  PICTURE_MAX_BYTES,
} from './api-errors';

const response = (status: number, error: unknown) =>
  new HttpErrorResponse({ status, error });

describe('badRequestReason', () => {
  it('translates a field that is too long', () => {
    expect(
      badRequestReason(
        response(400, ' nickname is longer than 50 characters. '),
      ),
    ).toBe('le pseudo dépasse 50 caractères.');
    expect(
      badRequestReason(
        response(400, 'phase2ChallongeUrl is longer than 3000 characters.'),
      ),
    ).toBe('le lien Challonge de la phase 2 dépasse 3000 caractères.');
  });

  it('translates a missing field', () => {
    expect(badRequestReason(response(400, 'name is required.'))).toBe(
      'le nom est obligatoire.',
    );
  });

  it('never shows an English sentence it cannot translate', () => {
    expect(badRequestReason(response(400, 'Malformed match ID.'))).toBeNull();
    expect(
      badRequestReason(response(400, 'unknownField is required.')),
    ).toBeNull();
  });

  it('ignores other statuses', () => {
    expect(badRequestReason(response(500, 'Boom'))).toBeNull();
    expect(badRequestReason(response(409, 'Already used.'))).toBeNull();
  });

  it('ignores bodies that are not a message', () => {
    expect(badRequestReason(response(400, null))).toBeNull();
    expect(badRequestReason(response(400, '   '))).toBeNull();
    expect(badRequestReason(response(400, { title: 'Bad' }))).toBeNull();
    expect(
      badRequestReason(response(400, '<html><body>400</body></html>')),
    ).toBeNull();
  });

  it('ignores errors that are not HTTP responses', () => {
    expect(badRequestReason(new Error('offline'))).toBeNull();
    expect(badRequestReason('nickname is required.')).toBeNull();
  });
});

describe('isPayloadTooLarge', () => {
  it('recognises a 413, with or without a body', () => {
    expect(
      isPayloadTooLarge(response(413, 'The picture is larger than 5 MB.')),
    ).toBe(true);
    expect(isPayloadTooLarge(response(413, null))).toBe(true);
  });

  it('ignores anything else', () => {
    expect(isPayloadTooLarge(response(400, 'Too large'))).toBe(false);
    expect(isPayloadTooLarge(new Error('413'))).toBe(false);
  });

  it('matches the API limit of 5 MB', () => {
    expect(PICTURE_MAX_BYTES).toBe(5_242_880);
  });
});

describe('hasKeycloakId', () => {
  it('accepts a player never signed in (null id)', () => {
    expect(hasKeycloakId({ id: 1, keycloakId: null })).toBe(true);
  });

  it('accepts a linked player', () => {
    expect(hasKeycloakId({ id: 1, keycloakId: 'abc' })).toBe(true);
  });

  it('refuses a player read without the field', () => {
    expect(hasKeycloakId({ id: 1, nickname: 'Val' })).toBe(false);
  });
});
