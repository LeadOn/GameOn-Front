/**
 * Player changelog: types of `changelog.json` (written by
 * `tools/changelog/changelog.mjs release`), semver ordering, the choice of
 * releases for the "Quoi de neuf" dialog and the rendering of entry texts.
 * Pure functions only: no Angular, no storage.
 */

export type ChangeKind = 'feature' | 'improvement' | 'fix';

export interface ChangelogEntry {
  kind: ChangeKind;
  /** Area of the site, a lowercase slug, or null. */
  scope: string | null;
  /** Simple Markdown, in French, written for players. */
  text: string;
}

export interface ChangelogRelease {
  version: string;
  /** ISO 8601, UTC. */
  date: string;
  title: string | null;
  entries: ChangelogEntry[];
}

export interface ChangelogGroup {
  kind: ChangeKind;
  label: string;
  entries: ChangelogEntry[];
}

/** Most releases the "Quoi de neuf" dialog shows at once. */
export const MAX_RELEASES_SHOWN = 5;

const GROUPS: readonly { kind: ChangeKind; label: string }[] = [
  { kind: 'feature', label: 'Nouveautés' },
  { kind: 'improvement', label: 'Améliorations' },
  { kind: 'fix', label: 'Corrections' },
];

interface Semver {
  major: number;
  minor: number;
  patch: number;
  prerelease: string[];
}

// semver.org's reference pattern.
const SEMVER_PATTERN =
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\+([0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*))?$/;

/** `1.10.0-beta.2+build` → its parts, or null if it is not semver. */
export function parseSemver(version: string): Semver | null {
  const match = SEMVER_PATTERN.exec(version.trim());
  if (!match) {
    return null;
  }
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    prerelease: match[4] ? match[4].split('.') : [],
  };
}

function compareIdentifiers(a: string, b: string): number {
  const aNumeric = /^\d+$/.test(a);
  const bNumeric = /^\d+$/.test(b);
  if (aNumeric && bNumeric) {
    return Number(a) - Number(b);
  }
  // A numeric identifier ranks below an alphanumeric one.
  if (aNumeric !== bNumeric) {
    return aNumeric ? -1 : 1;
  }
  return a < b ? -1 : a > b ? 1 : 0;
}

function compareParsed(a: Semver, b: Semver): number {
  const core = a.major - b.major || a.minor - b.minor || a.patch - b.patch;
  if (core !== 0) {
    return Math.sign(core);
  }
  // A pre-release ranks below its final version.
  if (a.prerelease.length === 0 || b.prerelease.length === 0) {
    return Math.sign(b.prerelease.length - a.prerelease.length);
  }
  const length = Math.min(a.prerelease.length, b.prerelease.length);
  for (let i = 0; i < length; i++) {
    const order = compareIdentifiers(
      a.prerelease[i] ?? '',
      b.prerelease[i] ?? '',
    );
    if (order !== 0) {
      return Math.sign(order);
    }
  }
  return Math.sign(a.prerelease.length - b.prerelease.length);
}

/**
 * Semver order: negative if `a` < `b`, 0 if equal (build metadata ignored),
 * positive if `a` > `b`. An invalid version ranks below every valid one.
 */
export function compareSemver(a: string, b: string): number {
  const parsedA = parseSemver(a);
  const parsedB = parseSemver(b);
  if (!parsedA || !parsedB) {
    return parsedA ? 1 : parsedB ? -1 : 0;
  }
  return compareParsed(parsedA, parsedB);
}

/** Valid releases, newest first. */
export function sortReleases(
  releases: readonly ChangelogRelease[],
): ChangelogRelease[] {
  return releases
    .filter((release) => parseSemver(release.version) !== null)
    .sort((a, b) => compareSemver(b.version, a.version));
}

/**
 * Valid releases up to the current version, newest first: a later one is not
 * deployed and is never announced. Empty if the current version is not semver.
 */
export function deployedReleases(
  releases: readonly ChangelogRelease[],
  currentVersion: string,
): ChangelogRelease[] {
  if (parseSemver(currentVersion) === null) {
    return [];
  }
  return sortReleases(releases).filter(
    (release) => compareSemver(release.version, currentVersion) <= 0,
  );
}

/**
 * Releases the "Quoi de neuf" dialog shows, newest first:
 * - nothing seen yet (or an unreadable value): the latest release alone;
 * - an older version seen: every release after it, up to the current
 *   version, at most {@link MAX_RELEASES_SHOWN};
 * - otherwise none.
 * A release later than the current version (not deployed) never shows, nor
 * one with neither title nor entry.
 */
export function releasesToShow(
  releases: readonly ChangelogRelease[],
  currentVersion: string,
  lastSeenVersion: string | null,
): ChangelogRelease[] {
  const deployed = deployedReleases(releases, currentVersion).filter(
    (release) => release.entries.length > 0 || !!release.title,
  );

  if (lastSeenVersion === null || parseSemver(lastSeenVersion) === null) {
    return deployed.slice(0, 1);
  }
  if (compareSemver(lastSeenVersion, currentVersion) >= 0) {
    return [];
  }
  return deployed
    .filter((release) => compareSemver(release.version, lastSeenVersion) > 0)
    .slice(0, MAX_RELEASES_SHOWN);
}

/** Entries by kind ("Nouveautés", "Améliorations", "Corrections"), empty kinds left out. */
export function groupEntries(
  entries: readonly ChangelogEntry[],
): ChangelogGroup[] {
  return GROUPS.map(({ kind, label }) => ({
    kind,
    label,
    entries: entries.filter((entry) => entry.kind === kind),
  })).filter((group) => group.entries.length > 0);
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderInline(escaped: string): string {
  // Code spans first, set aside so nothing inside them is interpreted.
  const codes: string[] = [];
  let html = escaped.replace(/`([^`\n]+)`/g, (_match, code: string) => {
    codes.push(code);
    return `\u0000${codes.length - 1}\u0000`;
  });
  // Links: http(s) only, anything else keeps its label as plain text.
  html = html.replace(
    /\[([^\]\n]+)\]\(([^)\s]+)\)/g,
    (_match, label: string, url: string) =>
      /^https?:\/\//i.test(url)
        ? `<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`
        : label,
  );
  html = html
    .replace(/\*\*(?!\s)(.+?)(?<!\s)\*\*/g, '<strong>$1</strong>')
    .replace(
      /(^|[^*\w])\*(?![\s*])(.+?)(?<![\s*])\*(?![*\w])/g,
      '$1<em>$2</em>',
    )
    .replace(/(^|[^\w])_(?![\s_])(.+?)(?<![\s_])_(?!\w)/g, '$1<em>$2</em>');
  return html.replace(
    /\u0000(\d+)\u0000/g,
    (_match, index: string) => `<code>${codes[Number(index)] ?? ''}</code>`,
  );
}

/**
 * Simple Markdown to HTML: paragraphs, `**bold**`, `*italic*` / `_italic_`,
 * `` `code` `` and `[links](https://…)`. Every other character is escaped, so
 * the output carries no HTML of its own; Angular sanitizes it again when it
 * is bound with `[innerHTML]`.
 */
export function renderChangelogMarkdown(text: string): string {
  return escapeHtml(text.replace(/\u0000/g, '').replace(/\r\n?/g, '\n'))
    .split(/\n[ \t]*\n/)
    .map((paragraph) => paragraph.trim().replace(/\s*\n\s*/g, ' '))
    .filter((paragraph) => paragraph !== '')
    .map((paragraph) => `<p>${renderInline(paragraph)}</p>`)
    .join('');
}
