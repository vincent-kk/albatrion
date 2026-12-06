import { expect, it } from 'vitest';

import { buildDefaultReplay } from './fixtures/defaultReplay/buildDefaultReplay';
import type { TaintCrossing } from './fixtures/defaultReplay/createTaintJudge';
import { replayCorpus } from './fixtures/defaultReplay/replayCorpus';

/**
 * The crossings rule B1 forbids that exist today, by site. Slice B removes each at its site and empties this list;
 * a crossing at any other site fails the test.
 */
const knownRed = [
  'publishRecordField.ts:35 node.__selectedDeclarationIds__ is the reading\'s selectedDeclarationIds',
  'readEffectiveType.ts:16-23 the misfit warning\'s expected.effective is the reading\'s types',
  'reportActiveGatedBranches.ts:31 the gated-branch warning\'s details.branches is the reading\'s branches',
  'projectField.ts:246 and readFieldNodeErrors.ts:27 a detached node\'s errors and the root reading\'s rank are both the shared EMPTY_ARRAY',
];

/**
 * Name the site of one crossing.
 * @param crossing - A handed-out object that is also reachable from the internal channels
 * @returns The known-red entry it belongs to, or a description of an unknown crossing
 */
function readSite({ holder, origin }: TaintCrossing): string {
  if (/^node \S* __selectedDeclarationIds__$/.test(holder) && origin.endsWith('.selectedDeclarationIds')) return knownRed[0];
  if (/^report \d+\.details\.expected\.effective$/.test(holder) && origin.endsWith('.types')) return knownRed[1];
  if (/^report \d+\.details\.branches$/.test(holder) && /\.activeGatedBranches\.\d+\.branches$/.test(origin)) return knownRed[2];
  if (/^node \S* __detachedReads__\.errors$/.test(holder) && origin.endsWith('.rank')) return knownRed[3];
  return `unknown: ${holder} <= ${origin}`;
}

it('hands out no object of the view, solved or outcome channels outside the four classes, but the known-red sites', async () => {
  const current = await buildDefaultReplay('current');
  const sites = new Map<string, string>();
  for (const [name, scene] of replayCorpus.reachedView)
    for (const crossing of current(scene, undefined, { taint: true }).taint ?? []) {
      const site = readSite(crossing);
      if (!sites.has(site)) sites.set(site, `${name}, step ${crossing.step}`);
    }
  expect([...sites.keys()].sort()).toStrictEqual([...knownRed].sort());
}, 300_000);
