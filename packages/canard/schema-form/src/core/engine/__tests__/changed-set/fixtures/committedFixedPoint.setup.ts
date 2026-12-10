import { createCorpus } from './corpus/createCorpus';
import type { CorpusScene } from './corpus/types';
import {
  type FixedPointObservation,
  observeFixedPoint,
} from './fixedPoint/observeFixedPoint';

/** Members of committed readings a fresh Solve does not reproduce, with both values. */
export const REFUTATIONS: Readonly<Record<string, readonly string[]>> = {
  'facts s2c branch closes to terminal and reopens': [
    '1 /on <- true operation 1 /c terminalSource: committed {"value":{"k":"a"}}, fresh absent',
    '4 /on <- true operation 1 /c terminalSource: committed {"value":{"k":"b"}}, fresh absent',
  ],
};

export const corpus = createCorpus();

export const observations = new Map<string, Promise<FixedPointObservation>>();

/** Run one scene once; later tests reuse its observation. */
export const observe = (scene: CorpusScene) => {
  let observation = observations.get(scene.name);
  if (!observation) {
    observation = observeFixedPoint(scene);
    observations.set(scene.name, observation);
  }
  return observation;
};
