// Design 3 section 4 scene 2: walk order is rank order. On corpus K the iteration order of
// view.fields, view.injects, view.resetInteraction, the flag evaluation hosts and the delivery's
// changed records is compared with comparePosition over the ranks of the solved readings.
import { describe, expect, it, vi } from 'vitest';

import { createCorpus } from './fixtures/corpus/createCorpus';
import type { CorpusScene } from './fixtures/corpus/types';
import {
  type OrderObservation,
  observeOrder,
} from './fixtures/order/observeOrder';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/probe/installEngineProbe'));

/** Adjacent pairs the trunk delivers out of rank order. */
const REFUTATIONS: Readonly<Record<string, readonly string[]>> = {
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

/** Child names after each step of the scenes scene 2 adds. */
const CHILDREN: Readonly<Record<string, readonly string[]>> = {
  'scene 2 middle property gated off and on': [
    'load /o: a,b,c',
    '1 /on <- false /o: a,c',
    '2 /on <- true /o: a,b,c',
  ],
  // A JavaScript object lists integer keys in ascending order, so '2' is authored first.
  "scene 2 properties named '10' and '2'": [
    'load /: 2,10',
    '1 /2 <- "deux" /: 2,10',
    '2 /10 <- "dix" /: 2,10',
  ],
  'scene 2 list after insert(0)': [
    'load /list: 0,1,2',
    '1 insert(0, 0) /list: 0,1,2,3',
    '2 /list/2 <- 9 /list: 0,1,2,3',
  ],
};

const corpus = createCorpus();
const observations = new Map<string, Promise<OrderObservation>>();

/** Run one scene once; later tests reuse its observation. */
const observe = (scene: CorpusScene) => {
  let observation = observations.get(scene.name);
  if (!observation) {
    observation = observeOrder(scene, ['', '/o', '/list']);
    observations.set(scene.name, observation);
  }
  return observation;
};

describe('iteration order against rank order', () => {
  for (const scene of corpus) {
    const refuted = REFUTATIONS[scene.name];
    if (refuted)
      it(`refutes design 3: the delivery's changed records are not in rank order in ${scene.name}`, async () => {
        expect((await observe(scene)).mismatches).toEqual(refuted);
      });
    else
      it(`every observed collection is in rank order in ${scene.name}`, async () => {
        expect((await observe(scene)).mismatches).toEqual([]);
      });
  }
});

it('checks every collection on a nonempty member list somewhere in the corpus', async () => {
  const totals: Record<string, number> = {};
  for (const scene of corpus)
    for (const [collection, size] of Object.entries(
      (await observe(scene)).checked,
    ))
      totals[collection] = (totals[collection] ?? 0) + size;
  expect(totals).toEqual({
    fields: 10_522,
    injects: 12,
    resetInteraction: 3,
    // D140: a flag is called only when what it reads changed, so fewer calls are checked.
    'flag hosts': 10,
    'delivery changed': 1_497,
  });
});

describe('child order of the scenes scene 2 adds', () => {
  for (const [name, expected] of Object.entries(CHILDREN))
    it(`records the children after each step of ${name}`, async () => {
      const scene = corpus.find((candidate) => candidate.name === name)!;
      const pointer = expected[0].slice(
        expected[0].indexOf(' ') + 1,
        expected[0].indexOf(':'),
      );
      const observed = (await observe(scene)).children.filter(
        (line) =>
          line.endsWith(`${pointer}:`) || line.includes(` ${pointer}: `),
      );
      expect(observed).toEqual(expected);
    });
});
