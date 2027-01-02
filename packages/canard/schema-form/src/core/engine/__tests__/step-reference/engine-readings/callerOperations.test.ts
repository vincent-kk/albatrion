import { expect, it } from 'vitest';

import { batchedWriteScenes } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/scenes/batchedWrites';
import { runSceneSteps } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/runSceneSteps';
import { FormWarningCode } from '@/schema-form/errors';

it.each([
  [
    'reference-to-a-shrunk-position',
    {
      'value /list': ['x', 'y'],
      'detached item1': true,
      reports: [`warning ${FormWarningCode.DetachedNodeWrite} write`],
    },
  ],
  [
    'reset-barrier-loads-the-cut-snapshot',
    {
      'value /list': ['a', 'b', 'r'],
      updater: [['a', 'b']],
    },
  ],
  [
    'merge-reads-a-non-enumerable-declared-key',
    {
      'value /o/a': 'B',
      'value /o/list': [],
    },
  ],
  [
    'context-change-after-marks',
    {
      'after: value /a': 'a1',
      'after: value /list': ['p'],
      'after: inactive /g': ['g1'],
      'value /a': 'a1',
      'value /list': ['p'],
      'inactive /g': ['g1'],
    },
  ],
] as const)(
  'reads %s on the engine using ordinary write calls',
  async (name, expected) => {
    const scene = batchedWriteScenes.find(
      ({ id }) => id === 'batched-writes/' + name,
    );
    if (!scene) throw new Error('expected scene ' + name);
    const { observation } = await runSceneSteps(scene, false);
    expect(observation).toEqual(expected);
  },
);
