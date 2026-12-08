import { expect, it } from 'vitest';

import { buildDefaultReplay } from './fixtures/defaultReplay/buildDefaultReplay';
import { generateBorrowReplays } from './fixtures/defaultReplay/generateBorrowReplays';
import { modelValueProducers } from './fixtures/defaultReplay/modelValueProducers';
import { readReplayCorpusCases } from './fixtures/defaultReplay/readReplayCorpusCases';
import type { ReplayScene } from './fixtures/defaultReplay/types';

/** A merge of raw extras exercises the data-only branch below the declared record. */
const rawExtrasMerge: ReplayScene = {
  schema: {
    type: 'object',
    properties: { box: { type: 'object', properties: { n: { type: 'number' } } } },
  },
  value: { box: { n: 1, raw: { left: 1 } } },
  operations: [{ kind: 'write', path: '/box', value: { raw: { right: 2 } }, merge: true }],
};

it('never returns an internal engine container from any registered model-value producer', async () => {
  const run = await buildDefaultReplay('current');
  const observed = new Set<string>();
  const scenes: readonly [string, string, ReplayScene][] = [
    ...readReplayCorpusCases(),
    ['raw extras merge', '', rawExtrasMerge],
    ['array extras', '', generateBorrowReplays(0)],
    ['array verbs', '', generateBorrowReplays(6)],
  ];
  for (const [name, label, scene] of scenes) {
    const { modelValueAudit } = run(scene, undefined, { taint: true, auditModelValues: true });
    expect(modelValueAudit?.containers, [name, label].join(' ')).toStrictEqual([]);
    for (const producer of Object.keys(modelValueAudit?.returns ?? {})) observed.add(producer);
  }
  expect(observed).toEqual(new Set(modelValueProducers.map(({ name }) => name)));
}, 300_000);
