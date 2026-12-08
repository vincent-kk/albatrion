import { expect, it } from 'vitest';

import { buildDefaultReplay } from './fixtures/defaultReplay/buildDefaultReplay';
import { createReplayTaintMutationProbe } from './fixtures/defaultReplay/createReplayTaintMutationProbe';
import type { TaintCrossing } from './fixtures/defaultReplay/createTaintJudge';
import { generateBorrowReplays } from './fixtures/defaultReplay/generateBorrowReplays';
import type { ReplayScene } from './fixtures/defaultReplay/types';

/** Changes one genuine compiled formula argument after the first publish. */
const formula: ReplayScene = {
  schema: { type: 'object', properties: {
    x: { type: 'number' }, f: { type: 'number', controls: { derived: '../x * 2' } },
  } },
  value: { x: 1 },
  operations: [{ kind: 'write', path: '/x', value: 2 }],
};

it.each([
  ['rank', formula, ({ holder, origin }: TaintCrossing) => holder.endsWith(' testRank') && origin.endsWith('.rank')],
  ['key', formula, ({ holder, origin }: TaintCrossing) => holder.startsWith('handler ') && origin.endsWith('.key')],
  ['bindings', generateBorrowReplays(4), ({ holder, origin }: TaintCrossing) =>
    holder.startsWith('payload ') && holder.endsWith('.testBindings') && origin.endsWith('.bindings')],
] as const)('reports the injected %s object at its actual receiver with producer taps enabled', async (kind, scene, matches) => {
  const [plain, mutated] = await Promise.all([
    buildDefaultReplay('current'), buildDefaultReplay('current', createReplayTaintMutationProbe(kind)),
  ]);
  expect(plain(scene, undefined, { taint: true }).taint?.filter(matches)).toStrictEqual([]);
  expect(mutated(scene, undefined, { taint: true }).taint?.filter(matches).length).toBeGreaterThan(0);
}, 60_000);
