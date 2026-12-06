import { expect, it } from 'vitest';

import { buildDefaultReplay } from './fixtures/defaultReplay/buildDefaultReplay';
import type { TaintCrossing } from './fixtures/defaultReplay/createTaintJudge';
import { replayCorpus } from './fixtures/defaultReplay/replayCorpus';

/**
 * The crossings rule B1 forbids that exist today, by site. Slice B removes the first four at their sites; the fifth
 * waits for the owner's boundary decision. A crossing at any other site, or a new origin at a listed site, fails.
 * Entry 4: the root reading's rank is the shared frozen EMPTY_ARRAY (winglet `Object.freeze([])`), which the engine
 * also uses as an empty default elsewhere; slice B gives the root rank an engine-own frozen empty constant.
 */
const knownRed = [
  'publishRecordField.ts:35 node.__selectedDeclarationIds__ is the reading\'s selectedDeclarationIds',
  'readEffectiveType.ts:16-23 the misfit warning\'s expected.effective (in the report and in runtime.misfitRecords) is the reading\'s types',
  'reportActiveGatedBranches.ts:31 the gated-branch warning\'s details.branches is the reading\'s branches',
  'projectField.ts:246 the root reading\'s rank is the shared EMPTY_ARRAY, also a detached node\'s errors, unbound errors and misfits (readFieldNodeErrors.ts:27, captureDetachedFieldNodeReads.ts:34-36), runtime.misfitRecords and runtime.misfitsMemoBuild paths',
  'createSettlementState.ts:25 the engine-made empty context when the caller gives none, returned by the published member FieldNode.context (runtime.context and runtime.deliveredContext); the same at the base ab8f148e0; pending the owner\'s boundary decision',
];

/**
 * Name the site of one crossing.
 * @param crossing - A handed-out object that is also reachable from the internal channels
 * @returns The known-red entry it belongs to, or a description of an unknown crossing
 */
function readSite({ holder, origin }: TaintCrossing): string {
  if (/^node \S* __selectedDeclarationIds__$/.test(holder) && origin.endsWith('.selectedDeclarationIds')) return knownRed[0];
  if (/^(report \d+|node \S* __runtime__\.misfitRecords\.\d+)\.details\.expected\.effective$|^node \S* __runtime__\.misfitRecords\.\d+\.expected\.effective$/.test(holder) &&
    origin.endsWith('.types')) return knownRed[1];
  if (/^report \d+\.details\.branches$/.test(holder) && /\.activeGatedBranches\.\d+\.branches$/.test(origin)) return knownRed[2];
  if (/^node \S* (__detachedReads__\.(errors|unboundErrors|misfits)|__runtime__\.misfitRecords|__runtime__\.misfitsMemoBuild\.memo\{[^}]*\}\.paths)$/.test(holder) &&
    origin.endsWith('.rank')) return knownRed[3];
  if (/^node \S* __runtime__\.(context|deliveredContext)$/.test(holder) && /^step \d+ solved\.context$/.test(origin)) return knownRed[4];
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
