import { expect, it } from 'vitest';

import { catalogue } from './scene-comparison/catalogue';
import { classifyScene } from './scene-comparison/classifyScene';

const scenes = catalogue.filter(
  ({ file }) => file === 'scenes/batchedWrites.ts',
);

it('reads every batched-write scene like the same calls in sequence', () => {
  for (const entry of scenes) {
    const batch = classifyScene(entry, 'batch');
    const sequence = classifyScene(entry, 'sequential');
    expect(batch.comparison.outside, entry.line).toBeUndefined();
    expect(batch.comparison.readings, entry.line).toEqual(
      sequence.comparison.readings,
    );
    expect(batch.classification, entry.line).toBe(sequence.classification);
  }
});
