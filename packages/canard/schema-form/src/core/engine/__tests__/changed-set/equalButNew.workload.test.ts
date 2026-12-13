// Design 4 section 5 scene e: equal but new. Every model value of corpus K that is a new object
// is judged by the strict producing equality of sentence 4 (written in the test from the design
// text); the identity-only changes scene 1 lists outside the record must be strictly equal. The
// reviewer's value pairs and scenes 7.8 and 7.9 pin published identities, events and gate calls.
import { describe, expect, it, vi } from 'vitest';

import { isScaleScene } from './fixtures/corpus/isScaleScene';
import { UNRECORDED, corpus, observe } from './fixtures/equalButNew.setup';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/probe/installEngineProbe'));

describe('new model values outside the record under the strict producing equality', () => {
  for (const scene of corpus.filter((scene) => isScaleScene(scene)))
    it(`every unrecorded new model value is strictly equal in ${scene.name}`, async () => {
      expect((await observe(scene)).unrecorded).toEqual(
        UNRECORDED[scene.name] ?? [],
      );
    });
});

it('counts the recorded new model values the strict equality would hand on', async () => {
  const counts: Record<string, string> = {};
  for (const scene of corpus) {
    const { recordedEqual, recordedChanged } = await observe(scene);
    if (recordedEqual)
      counts[scene.name] = `${recordedEqual} equal, ${recordedChanged} changed`;
  }
  expect(counts).toEqual({
    'facts s2a-alt derived reads ../t': '3 equal, 12 changed',
    'facts s2c branch closes to terminal and reopens': '12 equal, 43 changed',
    'facts x7 the same gate hosted outside': '3 equal, 24 changed',
    'scale context-change': '3 equal, 0 changed',
    'scene 5 flags and a reset predicate in authored order c, a, b':
      '3 equal, 6 changed',
  });
});
