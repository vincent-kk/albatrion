import { createCorpus } from './corpus/createCorpus';
import type { CorpusScene } from './corpus/types';
import {
  type OrderObservation,
  observeOrder,
} from './order/observeOrder';

/** Adjacent pairs the trunk delivers out of rank order. */
export const REFUTATIONS: Readonly<Record<string, readonly string[]>> = {
  'scale subtree-reset': [
    '2 operation delivery delivery changed: /scope/v15 before /',
  ],
  'scene 3 subtree reset': [
    '2 /scope resetSubtree() delivery delivery changed: /scope/y before /',
  ],
  'scene 3 batch of two writes': [
    '1 batch /a <- 3, /b <- 4 delivery delivery changed: /sum before /b',
  ],
};

export const corpus = createCorpus();

export const observations = new Map<string, Promise<OrderObservation>>();

/** Run one scene once; later tests reuse its observation. */
export const observe = (scene: CorpusScene) => {
  let observation = observations.get(scene.name);
  if (!observation) {
    observation = observeOrder(scene, ['', '/o', '/list']);
    observations.set(scene.name, observation);
  }
  return observation;
};
