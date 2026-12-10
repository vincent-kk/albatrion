import { createCorpus } from './corpus/createCorpus';
import { mountForm } from './corpus/mountForm';
import type { CorpusScene } from './corpus/types';
import { writeAt } from './corpus/writeAt';
import {
  type SolveFixedPointObservation,
  observeSolveFixedPoint,
} from './fixedPoint/observeSolveFixedPoint';

/** A host that reopens around a formula, between two plain fields. */
export const openingScope: CorpusScene = {
  name: 'fixed point opening scope with a formula inside',
  mount: () =>
    mountForm(
      {
        type: 'object',
        properties: {
          a: { type: 'string' },
          on: { type: 'boolean' },
          c: {
            type: 'object',
            properties: {
              k: { type: 'string' },
              d: { type: 'string', controls: { derived: '../k + "!"' } },
            },
            allOf: [
              { controls: { active: '../on' }, options: { terminal: true } },
            ],
          },
        },
      },
      { a: 'a', on: true, c: { k: 'x' } },
    ),
  steps: [writeAt('/on', false), writeAt('/c/k', 'y'), writeAt('/on', true)],
};

/** Members a Solve with nothing held does not reproduce, by scene. */
export const REFUTATIONS: Readonly<Record<string, readonly string[]>> = {};

export const scenes = [...createCorpus(), openingScope];

export const observations = new Map<string, Promise<SolveFixedPointObservation>>();

/** Run one scene once; later tests reuse its observation. */
export const observe = (scene: CorpusScene) => {
  let observation = observations.get(scene.name);
  if (!observation) {
    observation = observeSolveFixedPoint(scene);
    observations.set(scene.name, observation);
  }
  return observation;
};
