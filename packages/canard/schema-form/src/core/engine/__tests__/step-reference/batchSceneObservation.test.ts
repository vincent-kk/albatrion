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

it('pins the batched-write classifications with composition selected', () => {
  const results = Object.fromEntries(
    scenes.map((entry) => [
      entry.line,
      classifyScene(entry, 'batch', { batchMode: 'composed' }).classification,
    ]),
  );
  expect(results).toEqual({
    'batched-writes/untouched-union-keeps-its-value': 'same',
    'batched-writes/untouched-omit-empty-item': 'same',
    'batched-writes/untouched-nullable-item-without-value': 'same',
    'batched-writes/untouched-trailing-empty-items': 'same',
    'batched-writes/write-into-a-position-the-output-omits': 'same',
    'batched-writes/reference-to-a-shrunk-position': 'outside',
    'batched-writes/reset-barrier-revives-a-removed-reference': 'outside',
    'batched-writes/reset-barrier-loads-the-cut-snapshot': 'outside',
    'batched-writes/regrown-list-aligns-the-load-snapshot': 'differs',
    'batched-writes/merge-replaces-an-array-of-objects': 'same',
    'batched-writes/merge-reads-a-non-enumerable-declared-key': 'same',
    'batched-writes/null-host-released-by-a-union-child': 'same',
    'batched-writes/null-host-kept-by-an-inactive-candidate-merge': 'differs',
    'batched-writes/context-change-after-marks': 'outside',
    'batched-writes/out-of-range-remove-in-a-batch': 'differs',
    'batched-writes/find-sees-the-last-commit': 'same',
  });
});
