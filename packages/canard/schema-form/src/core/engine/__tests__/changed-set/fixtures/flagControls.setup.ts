import { createCorpus } from './corpus/createCorpus';
import { mountForm } from './corpus/mountForm';
import type { CorpusScene } from './corpus/types';
import { writeAt } from './corpus/writeAt';
import {
  type FlagChangeObservation,
  observeFlagChanges,
} from './flags/observeFlagChanges';

/** The reviewer's form: `f` is read-only by a schema keyword while `../on` holds. */
export const gatedReadOnly: CorpusScene = {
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
export const REFUTATIONS: Readonly<Record<string, readonly string[]>> = {
  'flags schema-level readOnly inside a gated allOf': [
    '1 /on <- true solve 1 /f {"visible":true,"readOnly":false,"disabled":false} -> {"visible":true,"readOnly":true,"disabled":false}',
    '2 /on <- false solve 1 /f {"visible":true,"readOnly":true,"disabled":false} -> {"visible":true,"readOnly":false,"disabled":false}',
  ],
};

export const corpus = createCorpus();

export const observations = new Map<string, Promise<FlagChangeObservation>>();

/** Run one scene once; later tests reuse its observation. */
export const observe = (scene: CorpusScene) => {
  let observation = observations.get(scene.name);
  if (!observation) {
    observation = observeFlagChanges(scene);
    observations.set(scene.name, observation);
  }
  return observation;
};
