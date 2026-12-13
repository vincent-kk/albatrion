// Design 4 section 5 scene g: flags. On corpus K, every reading whose flags changed between two
// Solves had a string flag control evaluated at it (or at an owner that declares it). The
// reviewer's scene: a schema-level readOnly inside a gated allOf changes flags.readOnly with no
// string flag control.
import { describe, expect, it, vi } from 'vitest';

import { createCorpus } from './fixtures/corpus/createCorpus';
import { mountForm } from './fixtures/corpus/mountForm';
import type { CorpusScene } from './fixtures/corpus/types';
import { writeAt } from './fixtures/corpus/writeAt';
import {
  type FlagChangeObservation,
  observeFlagChanges,
} from './fixtures/flags/observeFlagChanges';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/probe/installEngineProbe'));

/** The reviewer's form: `f` is read-only by a schema keyword while `../on` holds. */
const gatedReadOnly: CorpusScene = {
  name: 'flags schema-level readOnly inside a gated allOf',
  mount: () =>
    mountForm(
      {
        type: 'object',
        properties: {
          on: { type: 'boolean' },
          f: {
            type: 'string',
            allOf: [{ controls: { active: '../on' }, readOnly: true }],
          },
        },
      },
      { on: false, f: 'x' },
    ),
  steps: [writeAt('/on', true), writeAt('/on', false)],
};

/** Changed flags without a string flag control, by scene. */
// A schema-level readOnly selected by a gate changes flags.readOnly with no flag control at all:
// the flag is a function of the selection, which design 4 section 2.6 does not index.
const REFUTATIONS: Readonly<Record<string, readonly string[]>> = {
  'flags schema-level readOnly inside a gated allOf': [
    '1 /on <- true solve 1 /f {"visible":true,"readOnly":false,"disabled":false} -> {"visible":true,"readOnly":true,"disabled":false}',
    '2 /on <- false solve 1 /f {"visible":true,"readOnly":true,"disabled":false} -> {"visible":true,"readOnly":false,"disabled":false}',
  ],
};

const corpus = createCorpus();
const observations = new Map<string, Promise<FlagChangeObservation>>();

/** Run one scene once; later tests reuse its observation. */
const observe = (scene: CorpusScene) => {
  let observation = observations.get(scene.name);
  if (!observation) {
    observation = observeFlagChanges(scene);
    observations.set(scene.name, observation);
  }
  return observation;
};

describe('changed flags against string flag controls', () => {
  for (const scene of [...corpus, gatedReadOnly]) {
    const refuted = REFUTATIONS[scene.name];
    it(`${refuted ? 'refutes design 4: flags change without a string flag control in' : 'every changed flag has a string flag control in'} ${scene.name}`, async () => {
      expect((await observe(scene)).uncontrolled).toEqual(refuted ?? []);
    });
  }
});

it('finds changed flags in the corpus', async () => {
  let changed = 0;
  for (const scene of corpus) changed += (await observe(scene)).changed;
  expect(changed).toBe(1);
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
