import {
  ChangelogEntry,
  ChangelogRelease,
  compareSemver,
  deployedReleases,
  groupEntries,
  MAX_RELEASES_SHOWN,
  parseSemver,
  releasesToShow,
  renderChangelogMarkdown,
  sortReleases,
} from './changelog';

function release(
  version: string,
  entries: ChangelogEntry[] = [{ kind: 'fix', scope: null, text: version }],
  title: string | null = null,
): ChangelogRelease {
  return { version, date: '2026-12-12T10:00:00.000Z', title, entries };
}

const versions = (releases: ChangelogRelease[]) =>
  releases.map((r) => r.version);

describe('parseSemver', () => {
  it('reads the core and the pre-release', () => {
    expect(parseSemver('1.10.0-beta.2+build.5')).toEqual({
      major: 1,
      minor: 10,
      patch: 0,
      prerelease: ['beta', '2'],
    });
  });

  it('refuses what is not semver', () => {
    for (const value of ['', '1.0', 'v1.0.0', '01.0.0', '1.0.0-', 'abc']) {
      expect(parseSemver(value)).toBeNull();
    }
  });
});

describe('compareSemver', () => {
  it('compares numbers, not strings', () => {
    expect(compareSemver('1.10.0', '1.9.0')).toBeGreaterThan(0);
    expect(compareSemver('2.0.0', '10.0.0')).toBeLessThan(0);
    expect(compareSemver('1.0.10', '1.0.9')).toBeGreaterThan(0);
  });

  it('puts a pre-release before its final version', () => {
    expect(compareSemver('1.0.0-rc.1', '1.0.0')).toBeLessThan(0);
    expect(compareSemver('1.0.0', '1.0.0-rc.1')).toBeGreaterThan(0);
    expect(compareSemver('1.0.0-rc.1', '0.9.9')).toBeGreaterThan(0);
  });

  it('follows the semver.org pre-release order', () => {
    const ordered = [
      '1.0.0-alpha',
      '1.0.0-alpha.1',
      '1.0.0-alpha.beta',
      '1.0.0-beta',
      '1.0.0-beta.2',
      '1.0.0-beta.11',
      '1.0.0-rc.1',
      '1.0.0',
    ];
    for (let i = 1; i < ordered.length; i++) {
      expect(
        compareSemver(ordered[i - 1] ?? '', ordered[i] ?? ''),
      ).toBeLessThan(0);
    }
  });

  it('ignores build metadata', () => {
    expect(compareSemver('1.2.3+a', '1.2.3+b')).toBe(0);
  });

  it('ranks an invalid version below a valid one', () => {
    expect(compareSemver('nope', '0.0.1')).toBeLessThan(0);
    expect(compareSemver('0.0.1', 'nope')).toBeGreaterThan(0);
  });
});

describe('sortReleases', () => {
  it('sorts newest first and drops invalid versions', () => {
    expect(
      versions(
        sortReleases([
          release('1.9.0'),
          release('oops'),
          release('1.10.0'),
          release('1.10.0-rc.1'),
        ]),
      ),
    ).toEqual(['1.10.0', '1.10.0-rc.1', '1.9.0']);
  });
});

describe('deployedReleases', () => {
  it('keeps the releases up to the current version, newest first', () => {
    expect(
      versions(
        deployedReleases(
          [release('1.0.0'), release('1.2.0'), release('1.1.0')],
          '1.1.0',
        ),
      ),
    ).toEqual(['1.1.0', '1.0.0']);
  });

  it('keeps nothing when the current version is not semver', () => {
    expect(deployedReleases([release('1.0.0')], 'dev')).toEqual([]);
  });
});

describe('releasesToShow', () => {
  const history = [
    '1.10.0',
    '1.9.0',
    '1.8.0',
    '1.7.0',
    '1.6.0',
    '1.5.0',
    '1.4.0',
  ].map((v) => release(v));

  it('shows nothing when the changelog is empty', () => {
    expect(releasesToShow([], '1.0.0', null)).toEqual([]);
    expect(releasesToShow([], '1.0.0', '0.9.0')).toEqual([]);
  });

  it('shows the latest release alone on a first visit', () => {
    expect(versions(releasesToShow(history, '1.10.0', null))).toEqual([
      '1.10.0',
    ]);
  });

  it('treats an unreadable stored version as a first visit', () => {
    expect(versions(releasesToShow(history, '1.10.0', 'garbage'))).toEqual([
      '1.10.0',
    ]);
  });

  it('shows the releases after the one seen, newest first', () => {
    expect(versions(releasesToShow(history, '1.10.0', '1.8.0'))).toEqual([
      '1.10.0',
      '1.9.0',
    ]);
  });

  it(`shows ${MAX_RELEASES_SHOWN} releases at most`, () => {
    expect(versions(releasesToShow(history, '1.10.0', '1.0.0'))).toEqual([
      '1.10.0',
      '1.9.0',
      '1.8.0',
      '1.7.0',
      '1.6.0',
    ]);
  });

  it('shows nothing once the current version is seen', () => {
    expect(releasesToShow(history, '1.10.0', '1.10.0')).toEqual([]);
    expect(releasesToShow(history, '1.9.0', '1.10.0')).toEqual([]);
  });

  it('never announces a version later than the current one', () => {
    expect(versions(releasesToShow(history, '1.9.0', null))).toEqual(['1.9.0']);
    expect(versions(releasesToShow(history, '1.9.0', '1.7.0'))).toEqual([
      '1.9.0',
      '1.8.0',
    ]);
  });

  it('orders the releases whatever the order of the file', () => {
    const shuffled = [release('1.9.0'), release('1.10.0'), release('1.8.0')];
    expect(versions(releasesToShow(shuffled, '1.10.0', '1.8.0'))).toEqual([
      '1.10.0',
      '1.9.0',
    ]);
  });

  it('places a pre-release before its final version', () => {
    const withRc = [release('2.0.0'), release('2.0.0-rc.1'), release('1.9.0')];
    expect(versions(releasesToShow(withRc, '2.0.0', '2.0.0-rc.1'))).toEqual([
      '2.0.0',
    ]);
    expect(versions(releasesToShow(withRc, '2.0.0-rc.1', '1.9.0'))).toEqual([
      '2.0.0-rc.1',
    ]);
  });

  it('skips a release with neither title nor entry', () => {
    const releases = [
      release('1.2.0', []),
      release('1.1.0', [], 'Saison 2'),
      release('1.0.0'),
    ];
    expect(versions(releasesToShow(releases, '1.2.0', '1.0.0'))).toEqual([
      '1.1.0',
    ]);
  });

  it('shows nothing when the current version is not semver', () => {
    expect(releasesToShow(history, 'dev', null)).toEqual([]);
  });
});

describe('groupEntries', () => {
  it('groups by kind in the fixed order and leaves out empty kinds', () => {
    const groups = groupEntries([
      { kind: 'fix', scope: null, text: 'a' },
      { kind: 'feature', scope: 'stats', text: 'b' },
      { kind: 'fix', scope: null, text: 'c' },
    ]);
    expect(groups.map((g) => [g.label, g.entries.map((e) => e.text)])).toEqual([
      ['Nouveautés', ['b']],
      ['Corrections', ['a', 'c']],
    ]);
  });
});

describe('renderChangelogMarkdown', () => {
  it('renders paragraphs and inline marks', () => {
    expect(
      renderChangelogMarkdown(
        'Les **stats** se filtrent\npar *saison*.\n\nVoir `Saison 3` et _la suite_.',
      ),
    ).toBe(
      '<p>Les <strong>stats</strong> se filtrent par <em>saison</em>.</p>' +
        '<p>Voir <code>Saison 3</code> et <em>la suite</em>.</p>',
    );
  });

  it('renders http(s) links only', () => {
    expect(renderChangelogMarkdown('[JungleDiff](https://junglediff.fr)')).toBe(
      '<p><a href="https://junglediff.fr" target="_blank" rel="noopener noreferrer">JungleDiff</a></p>',
    );
    expect(renderChangelogMarkdown('[clic](javascript:void)')).toBe(
      '<p>clic</p>',
    );
  });

  it('escapes HTML', () => {
    expect(renderChangelogMarkdown('<img src=x onerror="alert(1)"> & co')).toBe(
      '<p>&lt;img src=x onerror=&quot;alert(1)&quot;&gt; &amp; co</p>',
    );
  });

  it('keeps the inside of code spans and of words as is', () => {
    expect(renderChangelogMarkdown('`**pas gras**` et snake_case_name')).toBe(
      '<p><code>**pas gras**</code> et snake_case_name</p>',
    );
  });
});
