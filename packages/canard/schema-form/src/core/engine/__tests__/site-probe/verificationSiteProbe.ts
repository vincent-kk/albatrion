// Loaded by vite.config.ts into the unit project when SCHEMA_FORM_SITE_PROBE is set, together with
// the setup file installSiteProbe.ts. The transform rewrites each listed call of verifyTrace or
// keepEqualResult in product modules (never in twin modules, whose id carries a query) into a call of
// the probe's stand-in, found on globalThis, with the site id, and wraps the kept Solve entry; line
// numbers do not move.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

import type { Plugin } from 'vite';

import { SITE_PROBE_KEY } from './siteProbeKey';
import { readSiteId, VERIFICATION_SITES } from './verificationSites';

const CALL = /\b(verifyTrace|keepEqualResult)\s*(<[^>(]*>)?\(/;
const SOLVE_ENTRY = 'core/engine/settle/solve/utils/graph/calculateSolution.ts';
const SOLVE_DECLARATION = 'export const calculateSolution = (';
/** Where the rewritten calls find the probe's stand-ins (installed by installSiteProbe.ts). */
const PROBE = `globalThis[Symbol.for(${JSON.stringify(SITE_PROBE_KEY)})]`;

/** Product source files under `sourceRoot`, relative to it; test and trace modules are left out. */
const listProductFiles = (sourceRoot: string, directory = sourceRoot): string[] =>
  readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    if (statSync(path).isDirectory())
      return name === '__tests__' || name === 'node_modules' ? [] : listProductFiles(sourceRoot, path);
    return /\.tsx?$/.test(name) && !/\.(test|spec)\.tsx?$/.test(name) ? [relative(sourceRoot, path)] : [];
  });

/** Lines (one-based) of a file's code that call a reuse decision, comment lines excluded. */
const readCallLines = (text: string): number[] =>
  text.split('\n').flatMap((line, index) =>
    CALL.test(line) && !/^\s*(\*|\/\/|\/\*)/.test(line) ? [index + 1] : []);

/**
 * Check, before any test runs, that every listed site holds its call and that no product file holds
 * an unlisted one; a mismatch throws, so the probe never runs with a site it cannot find.
 */
const checkSites = (sourceRoot: string) => {
  const problems: string[] = [];
  for (const file of listProductFiles(sourceRoot)) {
    if (file.startsWith('core/engine/utils/trace/')) continue;
    const lines = readCallLines(readFileSync(join(sourceRoot, file), 'utf8'));
    for (const line of lines)
      if (!VERIFICATION_SITES.some((site) => site.file === file && site.line === line))
        problems.push(`unlisted call at ${file}:${line}`);
  }
  for (const site of VERIFICATION_SITES) {
    const text = readFileSync(join(sourceRoot, site.file), 'utf8').split('\n')[site.line - 1] ?? '';
    if (!new RegExp(`\\b${site.callee}\\s*(<[^>(]*>)?\\(`).test(text))
      problems.push(`no ${site.callee} call at ${readSiteId(site)}`);
  }
  if (problems.length) throw new Error(`site probe: ${problems.join('; ')}`);
};

/** A text replacement on one line of one product module, applied to the kept graph only. */
interface Mutation {
  readonly file: string;
  readonly line: number;
  readonly from: string;
  readonly to: string;
}

/** The mutation named by SCHEMA_FORM_SITE_PROBE_MUTATE, or none. */
const readMutation = (): Mutation | undefined => {
  const text = process.env.SCHEMA_FORM_SITE_PROBE_MUTATE;
  return text ? (JSON.parse(text) as Mutation) : undefined;
};

/** Apply a mutation; throws when its line does not hold the text it replaces. */
const applyMutation = (code: string, mutation: Mutation): string => {
  const lines = code.split('\n');
  const line = lines[mutation.line - 1] ?? '';
  if (!line.includes(mutation.from))
    throw new Error(`site probe: no "${mutation.from}" at ${mutation.file}:${mutation.line}`);
  lines[mutation.line - 1] = line.replace(mutation.from, mutation.to);
  return lines.join('\n');
};

/**
 * The Vite plugin of the site probe: counts every evaluation of each listed reuse decision, and
 * forces the sites named in SCHEMA_FORM_SITE_PROBE_FORCE to answer "use the kept result". With
 * SCHEMA_FORM_SITE_PROBE_MUTATE (JSON `{ file, line, from, to }`, file relative to `src`) it also
 * replaces `from` by `to` on that line of the product module, never of a twin module, so the kept
 * Solve runs a mutant that the cold Solve does not.
 * @param sourceRoot - Absolute path of the package's `src` directory
 * @returns A plugin that rewrites the listed calls of product modules
 */
export function verificationSiteProbe(sourceRoot: string): Plugin {
  checkSites(sourceRoot);
  const mutation = readMutation();
  return {
    name: 'schema-form-verification-site-probe',
    enforce: 'pre',
    transform(code, id) {
      if (id.includes('?') || !id.startsWith(`${sourceRoot}/`)) return null;
      const file = relative(sourceRoot, id);
      if (mutation?.file === file) code = applyMutation(code, mutation);
      if (file === SOLVE_ENTRY) {
        if (!code.includes(SOLVE_DECLARATION)) throw new Error(`site probe: no "${SOLVE_DECLARATION}" in ${file}`);
        return `${code.replace(SOLVE_DECLARATION, 'const __siteProbeSolve = (')}\n` +
          `export const calculateSolution = (...args) => ${PROBE}.solve(__siteProbeSolve, args);\n`;
      }
      const sites = VERIFICATION_SITES.filter((site) => site.file === file);
      if (!sites.length) return mutation?.file === file ? code : null;
      const lines = code.split('\n');
      for (const site of sites) {
        const pattern = new RegExp(`\\b${site.callee}\\s*(<[^>(]*>)?\\(`);
        const line = lines[site.line - 1] ?? '';
        if (!pattern.test(line)) throw new Error(`site probe: no ${site.callee} call at ${readSiteId(site)}`);
        const stand = `${PROBE}.${site.callee === 'verifyTrace' ? 'verify' : 'keep'}`;
        lines[site.line - 1] = line.replace(pattern, (_, generic: string | undefined) =>
          `${stand}${generic ?? ''}(${JSON.stringify(readSiteId(site))}, `);
      }
      return lines.join('\n');
    },
  };
}
