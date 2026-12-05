import { expect, it } from 'vitest';

import { createDefaultScenario } from '../scale-table/fixtures/scenarios/defaultScenarios';
import { getDefaultReplays } from './fixtures/defaultReplay/getDefaultReplays';
import { replayCorpus } from './fixtures/defaultReplay/replayCorpus';

it.each(replayCorpus.scale)(
  'compares %s (%s) after a leaf write, context change, and subtree reset',
  async (_class, shape, leaf, subtree) => {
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

it.each(replayCorpus.producer)(
  'compares %s',
  async (name, scene) => {
    const replay = await getDefaultReplays(scene, name);
    expect(replay.frames.filter(({ stage }) => stage === 'commit')).toHaveLength(
      1 + (scene.operations?.length ?? 0),
    );
  },
  60_000,
);
