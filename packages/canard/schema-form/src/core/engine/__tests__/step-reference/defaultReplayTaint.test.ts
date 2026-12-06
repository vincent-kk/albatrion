import { expect, it } from 'vitest';

import { buildDefaultReplay } from './fixtures/defaultReplay/buildDefaultReplay';
import type { TaintCrossing } from './fixtures/defaultReplay/createTaintJudge';
import { replayCorpus } from './fixtures/defaultReplay/replayCorpus';

/**
 * Name the site of one crossing rule B1 forbids. No crossing is known: every one fails the test.
 * @param crossing - A handed-out object that is also reachable from the internal channels
 * @returns A description of the crossing
 */
function readSite({ holder, origin }: TaintCrossing): string {
  return `unknown: ${holder} <= ${origin}`;
}

it('hands out no object of the view, solved or outcome channels outside the four classes', async () => {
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
  expect([...sites.keys()]).toStrictEqual([]);
  // Where the caller supplies a context, every node hands out that very object.
  expect(mismatches).toStrictEqual([]);
}, 300_000);
