import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  provideRouter,
  RouterStateSnapshot,
  UrlTree,
} from '@angular/router';
import { AuthGuardData } from 'keycloak-angular';
import { isAccessAllowed } from './auth.guard';

function check(
  role: string | undefined,
  realmRoles: string[],
  authenticated = true,
): Promise<boolean | UrlTree> {
  const route = { data: role ? { role } : {} } as ActivatedRouteSnapshot;
  const authData = {
    authenticated,
    keycloak: {},
    grantedRoles: { realmRoles, resourceRoles: {} },
  } as unknown as AuthGuardData;

  return TestBed.runInInjectionContext(() =>
    isAccessAllowed(route, {} as RouterStateSnapshot, authData),
  );
}

describe('isAccessAllowed', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
  });

  it('lets a player with the exact role in', async () => {
    expect(
      await check('gameon_admin', ['default-roles-gameon', 'gameon_admin']),
    ).toBe(true);
  });

  it('does not match a role that only contains the required name', async () => {
    const result = await check('gameon_admin', [
      'default-roles-gameon',
      'gameon_admin_readonly',
    ]);
    expect(result).toBeInstanceOf(UrlTree);
    expect(result.toString()).toBe('/');
  });

  it('sends a signed-out visitor home', async () => {
    const result = await check('default-roles-gameon', [], false);
    expect(result.toString()).toBe('/');
  });

  it('refuses a route that declares no role', async () => {
    expect(await check(undefined, ['gameon_admin'])).toBe(false);
  });
});
