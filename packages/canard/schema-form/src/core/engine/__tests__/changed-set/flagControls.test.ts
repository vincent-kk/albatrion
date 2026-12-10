// Design 4 section 5 scene g: flags. On corpus K, every reading whose flags changed between two
// Solves had a string flag control evaluated at it (or at an owner that declares it). The
// reviewer's scene: a schema-level readOnly inside a gated allOf changes flags.readOnly with no
// string flag control.
import { describe, expect, it, vi } from 'vitest';

import { isScaleScene } from './fixtures/corpus/isScaleScene';
import { gatedReadOnly, REFUTATIONS, corpus, observe } from './fixtures/flagControls.setup';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/probe/installEngineProbe'));

describe('changed flags against string flag controls', () => {
  for (const scene of [...corpus, gatedReadOnly].filter((scene) => !isScaleScene(scene))) {
    const refuted = REFUTATIONS[scene.name];
    it(`${refuted ? 'refutes design 4: flags change without a string flag control in' : 'every changed flag has a string flag control in'} ${scene.name}`, async () => {
      expect((await observe(scene)).uncontrolled).toEqual(refuted ?? []);
    });
  }
});

// Under decisions.md "Flags are computed only when what they read changed", a flag result is a
// register whose change names its fields in the journal, so no flag change lies outside it.
it('names every reading whose flags changed in the journal of its Solve', async () => {
  const unjournaled: string[] = [];
  for (const scene of [...corpus, gatedReadOnly])
    unjournaled.push(
      ...(await observe(scene)).unjournaled.map((line) => `${scene.name}: ${line}`),
    );
  expect(unjournaled).toEqual([]);
});
