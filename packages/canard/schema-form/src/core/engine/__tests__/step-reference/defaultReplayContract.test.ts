import { expect, it } from 'vitest';

import { FormErrorCode } from '@/schema-form/errors';

import { getDefaultReplays } from './fixtures/defaultReplay/getDefaultReplays';
import { replayCorpus } from './fixtures/defaultReplay/replayCorpus';

it.each(replayCorpus.contract)('replays %s', async (...[shape, scenes, pins]) => {
  for (const [index, scene] of scenes.entries()) {
    const result = await getDefaultReplays(scene, `${shape} · ${index + 1}`);
    expect(result.outcomes).not.toHaveLength(0);
    if (shape === 'terminal opening and closing change a remote flag read') {
      expect(result.outputs[0]).not.toHaveProperty('box.child');
      expect(result.outputs[1]).toHaveProperty('box.child', 1);
    }
    expect(result.thrownCode).toBe(
      shape === 'refusal at depth 513'
        ? FormErrorCode.RecursiveShapeDiverged
        : undefined,
    );
    const pin = pins?.[index];
    if (pin) {
      const first = result.frames.find(({ stage }) => stage === 'choice');
      const [incidences, winningField] = pin;
      expect(first?.defaultDependencies).toEqual([
        'array', expect.any(Number), incidences, expect.any(Array),
      ]);
      if (winningField)
        expect(first?.target).toMatchObject({ address: { path: [winningField] } });
    }
  }
}, 60_000);
