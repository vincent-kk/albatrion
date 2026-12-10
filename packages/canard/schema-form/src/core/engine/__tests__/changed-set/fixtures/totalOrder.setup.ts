import { createCorpus } from './corpus/createCorpus';
import type { CorpusScene } from './corpus/types';
import { createOrderScenes } from './order/createOrderScenes';
import {
  type TotalOrderObservation,
  observeTotalOrder,
} from './order/observeTotalOrder';

/** Adjacent members whose order the comparator does not reproduce, by scene. */
export const REFUTATIONS: Readonly<Record<string, readonly string[]>> = {};

export const scenes = [...createCorpus(), ...createOrderScenes()];

export const observations = new Map<string, Promise<TotalOrderObservation>>();

/** Run one scene once; later tests reuse its observation. */
export const observe = (scene: CorpusScene) => {
  let observation = observations.get(scene.name);
  if (!observation) {
    observation = observeTotalOrder(scene);
    observations.set(scene.name, observation);
  }
  return observation;
};
