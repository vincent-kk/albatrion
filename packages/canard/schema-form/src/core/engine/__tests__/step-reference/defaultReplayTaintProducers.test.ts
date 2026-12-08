import { expect, it } from 'vitest';

import { buildDefaultReplay } from './fixtures/defaultReplay/buildDefaultReplay';
import { readModelValueProducerAnchors } from './fixtures/defaultReplay/readModelValueProducerAnchors';
import { modelValueProducers } from './fixtures/defaultReplay/modelValueProducers';
import { readReplayCorpusCases } from './fixtures/defaultReplay/readReplayCorpusCases';
import { unreachedModelValueProducerAnchors } from './fixtures/defaultReplay/unreachedModelValueProducerAnchors';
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

/** A raw tuple position reaches both the edit and publish value builders. */
const tupleExtras: ReplayScene = {
  schema: { type: 'object', properties: {
    list: { type: 'array', prefixItems: [{ type: 'number' }] },
  } },
  value: { list: [1, 'raw'] },
  operations: [{ kind: 'update', path: '/list', index: 1, value: 3 }],
};

it('never returns an internal engine container from any registered model-value producer', async () => {
  const run = await buildDefaultReplay('current');
  const observed = new Set<string>();
  const scenes: readonly [string, string, ReplayScene][] = [
    ...readReplayCorpusCases(),
    ['raw extras merge', '', rawExtrasMerge],
    ['raw tuple position', '', tupleExtras],
  ];
  for (const [name, label, scene] of scenes) {
    const { modelValueAudit } = run(scene, undefined, { taint: true, auditModelValues: true });
    expect(modelValueAudit?.containers, [name, label].join(' ')).toStrictEqual([]);
    expect(modelValueAudit?.rejectedLeaves, [name, label].join(' ')).toStrictEqual([]);
    for (const { constructorName } of modelValueAudit?.nonPlainLeaves ?? [])
      expect(['Date', 'File', 'Blob']).toContain(constructorName);
    for (const anchor of Object.keys(modelValueAudit?.anchors ?? {})) observed.add(anchor);
  }
  const expected = [...new Set(modelValueProducers.map(({ file }) => file))].flatMap(readModelValueProducerAnchors);
  expect(expected.filter(({ id }) => !observed.has(id)).map(({ id }) => id))
    .toStrictEqual(Object.keys(unreachedModelValueProducerAnchors));
}, 300_000);
