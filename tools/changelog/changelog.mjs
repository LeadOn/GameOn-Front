#!/usr/bin/env node
// Player changelog: validates the `.changes/` fragments, turns them into a
// release of `changelog.json` and `CHANGELOG.md`, and prints a release's notes.
// No dependency: Node's standard library only. See `.changes/README.md`.
//
//   node tools/changelog/changelog.mjs check [--base <ref>] [--allow-empty]
//   node tools/changelog/changelog.mjs release [<version>] [--title "…"] [--allow-empty]
//   node tools/changelog/changelog.mjs notes [<version>]

import { execFileSync } from "node:child_process";
import {
  existsSync,
  readFileSync,
  readdirSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const CHANGES_DIR = join(ROOT, ".changes");
const JSON_FILE = join(ROOT, "changelog.json");
const MD_FILE = join(ROOT, "CHANGELOG.md");
const PACKAGE_FILE = join(ROOT, "package.json");

const KINDS = ["feature", "improvement", "fix"];
const SECTION_TITLES = {
  feature: "Nouveautés",
  improvement: "Améliorations",
  fix: "Corrections",
};
const SCOPE_PATTERN = /^[a-z0-9-]{1,40}$/;
const FILE_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*\.md$/;
const MAX_TEXT_LENGTH = 1000;
// The changelog is read by players, not developers: the most common
// technical terms are refused (see "Écrire pour un joueur" in .changes/README.md).
// A safety net, not a substitute for proofreading.
const JARGON = [
  "refacto",
  "refactor(?:ing|isation|isé|isée)?",
  "composants?",
  "components?",
  "api",
  "endpoints?",
  "back-?end",
  "front-?end",
  "angular",
  "typescript",
  "javascript",
  "tailwind",
  "keycloak",
  "ngrx",
  "npm",
  "bundle",
  "commits?",
  "merge",
  "pull request",
  "pr",
  "dépendances?",
  "dependenc(?:y|ies)",
  "packages?",
  "css",
  "html",
  "json",
  "localstorage",
  "service worker",
  "dto",
  "regex",
  "null",
  "undefined",
  "logs?",
  "lint",
  "build",
  "deploy",
  "hotfix",
  "fix",
  "debug",
  "ids?",
  "urls?",
  "params?",
];
const JARGON_PATTERN = new RegExp(
  `(?<![\\p{L}\\p{N}_])(?:${JARGON.join("|")})(?![\\p{L}\\p{N}_])`,
  "giu",
);

/** Problems that make a text unreadable for a player: code and technical terms. */
function jargonProblems(text) {
  const problems = [];
  // Link targets are addresses, not prose.
  const prose = text.replace(/\]\([^)]*\)/g, "]");
  if (prose.includes("`"))
    problems.push(
      "code (`…`) : décrivez ce que le joueur voit, pas le code (voir « Écrire pour un joueur » dans .changes/README.md)",
    );
  const terms = [
    ...new Set(
      [...prose.matchAll(JARGON_PATTERN)].map((m) => m[0].toLowerCase()),
    ),
  ];
  if (terms.length > 0)
    problems.push(
      `terme(s) technique(s) : ${terms.map((term) => `« ${term} »`).join(", ")} : écrivez pour un joueur, sans jargon (voir « Écrire pour un joueur » dans .changes/README.md)`,
    );
  return problems;
}

// semver.org's reference pattern.
const SEMVER_PATTERN =
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\+([0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*))?$/;
const MD_HEADER =
  "# Changelog\n\nCe qui change pour les joueurs de GameOn!, version par version. Ce fichier est écrit par\n`npm run changelog:release` à partir des fragments de `.changes/` : ne le modifiez pas à la main.\n";

class UsageError extends Error {}

// ---------------------------------------------------------------- arguments

function parseArgs(argv) {
  const [command, ...rest] = argv;
  const positional = [];
  const flags = { base: null, title: null, allowEmpty: false };
  for (let i = 0; i < rest.length; i++) {
    const arg = rest[i];
    if (arg === "--allow-empty") flags.allowEmpty = true;
    else if (arg === "--base" || arg === "--title") {
      const value = rest[++i];
      if (value === undefined || value.startsWith("--"))
        throw new UsageError(`${arg} attend une valeur.`);
      flags[arg.slice(2)] = value;
    } else if (arg.startsWith("--base="))
      flags.base = arg.slice("--base=".length);
    else if (arg.startsWith("--title="))
      flags.title = arg.slice("--title=".length);
    else if (arg.startsWith("--"))
      throw new UsageError(`Option inconnue : ${arg}`);
    else positional.push(arg);
  }
  return { command, positional, flags };
}

// ---------------------------------------------------------------- fragments

function fragmentFileNames() {
  if (!existsSync(CHANGES_DIR)) return [];
  return readdirSync(CHANGES_DIR, { withFileTypes: true })
    .filter(
      (entry) =>
        entry.isFile() &&
        entry.name.endsWith(".md") &&
        entry.name !== "README.md",
    )
    .map((entry) => entry.name)
    .sort();
}

/** Reads one fragment: `{ entry }` when valid, `{ errors }` otherwise. */
function parseFragment(fileName) {
  const errors = [];
  if (!FILE_PATTERN.test(fileName)) {
    errors.push(
      "nom de fichier attendu en kebab-case minuscule (ex. filtre-par-saison.md)",
    );
  }
  const raw = readFileSync(join(CHANGES_DIR, fileName), "utf8")
    .replace(/^﻿/, "")
    .replace(/\r\n?/g, "\n");
  const match = /^---\n([\s\S]*?)\n---[ \t]*(?:\n|$)([\s\S]*)$/.exec(raw);
  if (!match) {
    errors.push(
      "en-tête manquant : le fichier doit commencer par un bloc '---' contenant au moins 'kind:'",
    );
    return { errors };
  }
  const [, header = "", body = ""] = match;

  const fields = {};
  for (const line of header.split("\n")) {
    if (line.trim() === "" || line.trim().startsWith("#")) continue;
    const field = /^([A-Za-z]+)\s*:\s*(.*)$/.exec(line);
    if (!field) {
      errors.push(`ligne d'en-tête illisible : « ${line.trim()} »`);
      continue;
    }
    const key = field[1] ?? "";
    const value = (field[2] ?? "").trim().replace(/^(['"])(.*)\1$/, "$2");
    if (key !== "kind" && key !== "scope")
      errors.push(
        `champ d'en-tête inconnu : « ${key} » (seuls kind et scope existent)`,
      );
    else if (key in fields) errors.push(`champ « ${key} » répété`);
    else fields[key] = value;
  }

  if (!("kind" in fields) || fields.kind === "")
    errors.push(`kind manquant (${KINDS.join(", ")})`);
  else if (!KINDS.includes(fields.kind))
    errors.push(
      `kind inconnu : « ${fields.kind} » (attendu : ${KINDS.join(", ")})`,
    );

  let scope = null;
  if ("scope" in fields && fields.scope !== "") {
    if (SCOPE_PATTERN.test(fields.scope)) scope = fields.scope;
    else
      errors.push(
        `scope invalide : « ${fields.scope} » (a-z, 0-9 et tirets, 40 caractères au plus)`,
      );
  }

  const text = body.trim();
  if (text === "")
    errors.push(
      "texte vide : décrivez le changement pour un joueur, en français",
    );
  else if (text.length > MAX_TEXT_LENGTH)
    errors.push(
      `texte trop long : ${text.length} caractères (${MAX_TEXT_LENGTH} au plus)`,
    );
  errors.push(...jargonProblems(text));

  return errors.length > 0
    ? { errors }
    : { entry: { kind: fields.kind, scope, text } };
}

/** Validates every fragment; throws with every problem listed if any is invalid. */
function readFragments() {
  const fragments = [];
  const problems = [];
  for (const fileName of fragmentFileNames()) {
    const { entry, errors } = parseFragment(fileName);
    if (errors)
      problems.push(
        ...errors.map((error) => `  .changes/${fileName} : ${error}`),
      );
    else fragments.push({ fileName, entry });
  }
  if (problems.length > 0) {
    throw new Error(
      `Fragments invalides (voir .changes/README.md) :\n${problems.join("\n")}`,
    );
  }
  return fragments;
}

/** Fragments the current branch adds compared to `ref` (commits, working tree and untracked files). */
function fragmentsAddedSince(ref) {
  const git = (...args) =>
    execFileSync("git", args, { cwd: ROOT, encoding: "utf8" });
  let mergeBase;
  try {
    mergeBase = git("merge-base", ref, "HEAD").trim();
  } catch {
    throw new Error(`Référence git introuvable : ${ref}`);
  }
  const added = git(
    "diff",
    "--name-only",
    "--diff-filter=A",
    mergeBase,
    "--",
    ".changes",
  )
    .split("\n")
    .concat(
      git("ls-files", "--others", "--exclude-standard", "--", ".changes").split(
        "\n",
      ),
    );
  return [...new Set(added.map((path) => path.trim()).filter(Boolean))].filter(
    (path) =>
      path.endsWith(".md") &&
      path !== ".changes/README.md" &&
      existsSync(join(ROOT, path)),
  );
}

// ---------------------------------------------------------------- releases

function readPackageVersion() {
  return JSON.parse(readFileSync(PACKAGE_FILE, "utf8")).version;
}

function readReleases() {
  if (!existsSync(JSON_FILE)) return [];
  const releases = JSON.parse(readFileSync(JSON_FILE, "utf8"));
  if (!Array.isArray(releases))
    throw new Error("changelog.json doit contenir un tableau de releases.");
  return releases;
}

/** Semver equality: build metadata does not count. */
function sameVersion(a, b) {
  return a.split("+")[0] === b.split("+")[0];
}

function orderEntries(fragments) {
  return fragments
    .map((fragment, index) => ({ ...fragment, index }))
    .sort(
      (a, b) =>
        KINDS.indexOf(a.entry.kind) - KINDS.indexOf(b.entry.kind) ||
        a.index - b.index,
    )
    .map(({ entry }) => entry);
}

/** The Markdown section of one release, as written in CHANGELOG.md. */
function releaseMarkdown(release) {
  const lines = [`## ${release.version} — ${release.date.slice(0, 10)}`, ""];
  if (release.title) lines.push(`**${release.title}**`, "");
  if (release.entries.length === 0)
    lines.push("Aucun changement visible pour les joueurs.", "");
  for (const kind of KINDS) {
    const entries = release.entries.filter((entry) => entry.kind === kind);
    if (entries.length === 0) continue;
    lines.push(`### ${SECTION_TITLES[kind]}`, "");
    for (const entry of entries) {
      // Continuation lines are indented so a multi-paragraph text stays in its item.
      const text = entry.text
        .replace(/\n/g, "\n  ")
        .replace(/\n {2}\n/g, "\n\n");
      lines.push(`- ${entry.scope ? `**${entry.scope}** : ` : ""}${text}`);
    }
    lines.push("");
  }
  return `${lines.join("\n").trimEnd()}\n`;
}

function prependToMarkdown(section) {
  const current = existsSync(MD_FILE)
    ? readFileSync(MD_FILE, "utf8").replace(/\r\n?/g, "\n")
    : MD_HEADER;
  const firstRelease = current.search(/^## /m);
  const next =
    firstRelease === -1
      ? `${current.trimEnd()}\n\n${section}`
      : `${current.slice(0, firstRelease)}${section}\n${current.slice(firstRelease)}`;
  writeFileSync(MD_FILE, next);
}

// ---------------------------------------------------------------- commands

function check({ flags }) {
  const fragments = readFragments();
  console.log(`${fragments.length} fragment(s) valide(s) dans .changes/.`);
  if (flags.base) {
    const added = fragmentsAddedSince(flags.base);
    if (added.length === 0 && !flags.allowEmpty) {
      throw new Error(
        `Aucun fragment ajouté depuis ${flags.base}. Ajoutez un fichier dans .changes/ (voir .changes/README.md),\n` +
          "ou passez --allow-empty si la branche ne change rien pour les joueurs.",
      );
    }
    console.log(
      added.length > 0
        ? `${added.length} fragment(s) ajouté(s) depuis ${flags.base} : ${added.join(", ")}.`
        : `Aucun fragment ajouté depuis ${flags.base} (--allow-empty).`,
    );
  }
}

function release({ positional, flags }) {
  const version = positional[0] ?? readPackageVersion();
  if (!SEMVER_PATTERN.test(version))
    throw new Error(
      `Version invalide : « ${version} » n'est pas du semver (ex. 9.1.0).`,
    );
  const releases = readReleases();
  if (releases.some((existing) => sameVersion(existing.version, version))) {
    throw new Error(`La version ${version} est déjà dans changelog.json.`);
  }
  if (fragmentFileNames().length === 0 && !flags.allowEmpty) {
    throw new Error(
      "Aucun fragment dans .changes/ : rien à publier (--allow-empty pour une release sans changement visible).",
    );
  }
  const titleProblems = flags.title ? jargonProblems(flags.title) : [];
  if (titleProblems.length > 0)
    throw new Error(`Titre refusé, ${titleProblems.join(" ; ")}`);
  const fragments = readFragments();

  const entry = {
    version,
    date: new Date().toISOString(),
    title: flags.title?.trim() || null,
    entries: orderEntries(fragments),
  };
  writeFileSync(
    JSON_FILE,
    `${JSON.stringify([entry, ...releases], null, 2)}\n`,
  );
  prependToMarkdown(releaseMarkdown(entry));
  for (const { fileName } of fragments) unlinkSync(join(CHANGES_DIR, fileName));

  console.log(
    `Release ${version} : ${entry.entries.length} entrée(s) ajoutée(s) à changelog.json et CHANGELOG.md, ` +
      `${fragments.length} fragment(s) supprimé(s).`,
  );
}

function notes({ positional }) {
  const version = positional[0] ?? readPackageVersion();
  const found = readReleases().find((existing) =>
    sameVersion(existing.version, version),
  );
  if (!found)
    throw new Error(`La version ${version} n'est pas dans changelog.json.`);
  process.stdout.write(releaseMarkdown(found));
}

const COMMANDS = { check, release, notes };
const USAGE = `Usage :
  changelog check [--base <ref>] [--allow-empty]
  changelog release [<version>] [--title "…"] [--allow-empty]
  changelog notes [<version>]`;

try {
  const args = parseArgs(process.argv.slice(2));
  const run = COMMANDS[args.command];
  if (!run)
    throw new UsageError(
      args.command
        ? `Commande inconnue : ${args.command}`
        : "Commande manquante.",
    );
  run(args);
} catch (error) {
  console.error(`changelog : ${error.message}`);
  if (error instanceof UsageError) console.error(USAGE);
  process.exit(1);
}
