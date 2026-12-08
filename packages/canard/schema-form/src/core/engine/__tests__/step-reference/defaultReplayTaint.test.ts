import { expect, it } from 'vitest';

import { buildDefaultReplay } from './fixtures/defaultReplay/buildDefaultReplay';
import type { TaintCrossing } from './fixtures/defaultReplay/createTaintJudge';
import { replayCorpus } from './fixtures/defaultReplay/replayCorpus';

/**
 * The crossings rule B1 forbids that exist today, by site. A crossing at any other site, or a new origin at a listed
 * site, fails. Entry 1: a frozen empty constant shared by the package; splitting it changes object labels in eight
 * labelled late captures. The shared array remains a reported metadata alias.
 */
const knownRed = [
  'projectField.ts:246 and readSelectedOptions.ts:11,37 the root reading\'s rank and settings.projection.propertyOrder are the package-wide EMPTY_ARRAY (winglet `Object.freeze([])`), also a detached node\'s errors, misfits and unboundErrors (readFieldNodeErrors.ts:27, captureDetachedFieldNodeReads.ts:34-36), runtime.misfitRecords and the runtime.misfitsMemoBuild paths',
];

/**
 * Name the site of one crossing.
 * @param crossing - A handed-out object that is also reachable from the internal channels
 * @returns The known-red entry it belongs to, or a description of an unknown crossing
 */
function readSite({ holder, origin }: TaintCrossing): string {
  if (/^node \S* (__detachedReads__\.(errors|unboundErrors|misfits)|__runtime__\.misfitRecords|__runtime__\.misfitsMemoBuild\.memo\{[^}]*\}\.paths)$/.test(holder) &&
    (origin.endsWith('.rank') || origin.endsWith('.settings.projection.propertyOrder'))) return knownRed[0];
  return `unknown: ${holder} <= ${origin}`;
}

it('hands out no object of the view, solved or outcome channels outside the four classes, but the known-red sites', async () => {
  const current = await buildDefaultReplay('current');
  const sites = new Map<string, string>();
  const mismatches: string[] = [];
  for (const [name, scene] of replayCorpus.reachedView) {
    const result = current(scene, undefined, { taint: true });
    for (const crossing of result.taint ?? []) {
      const site = readSite(crossing);
      if (!sites.has(site)) sites.set(site, `${name}, step ${crossing.step}`);
    }
    for (const mismatch of result.contextMismatches ?? []) mismatches.push(`${name}: ${mismatch}`);
  }
  expect([...sites.keys()].sort()).toStrictEqual([...knownRed].sort());
  // Each node hands out the last accepted context reference.
  expect(mismatches).toStrictEqual([]);
}, 300_000);
