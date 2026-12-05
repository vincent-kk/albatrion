import { expect, it } from 'vitest';

import {
  type DefaultScenario,
  createDefaultScenario,
} from '../scale-table/fixtures/scenarios/defaultScenarios';
import { producerReplays } from './fixtures/defaultReplay/extendedDefaultReplays';
import { getDefaultReplays } from './fixtures/defaultReplay/getDefaultReplays';

it.each([
  ['flat', '/v0', '/v0'],
  ['chain', '/v0', '/v0'],
  ['shared-gate', '/v0', '/v0'],
  ['container', '/box/v0', '/box'],
  ['cycle', '/v0', '/v0'],
  ['array-length', '/list/0/value', '/list/0'],
  ['deep', '/value', '/next'],
  ['automatic-off', '/v0', '/v0'],
] satisfies readonly [Exclude<DefaultScenario, 'leaf-write'>, string, string][])(
  'compares width-eight %s after a leaf write, context change, and subtree reset',
  async (shape, leaf, subtree) => {
    const input = createDefaultScenario(shape, 8);
    if (!input) throw new Error(`Missing width-eight form for ${shape}`);
    const replay = await getDefaultReplays(
      {
        schema: input.schema,
        value: {},
        disableAutomaticWrites: shape === 'automatic-off',
        operations: [
          { kind: 'write', path: leaf, value: 2 },
          { kind: 'context', value: { visibleRole: true } },
          { kind: 'reset', path: subtree },
        ],
      },
      `${shape} · 8 · post-load operations`,
    );
    expect(replay.outputs).toHaveLength(4);
    expect(replay.frames.filter(({ stage }) => stage === 'commit')).toHaveLength(
      4,
    );
  },
  60_000,
);

it.each([
  ['attached handlers in an unchanged run', producerReplays.attached],
  ['array of records', producerReplays.records],
  ['union alternative', producerReplays.alternative],
  ['terminal container', producerReplays.terminal],
  ['siblings reading their parent', producerReplays.parentReads],
  ['nested equal writers', producerReplays.equalWriters],
  ['ring with a one-way wait', producerReplays.oneWayWait],
])(
  'compares %s',
  async (name, scene) => {
    const replay = await getDefaultReplays(scene, name);
    expect(replay.frames.filter(({ stage }) => stage === 'commit')).toHaveLength(
      1 + (scene.operations?.length ?? 0),
    );
  },
  60_000,
);
