// Slice 6 judge W: after every Solve, the product's view walk returns, member by member, what
// today's full walk frozen in fixtures/fullWalk/frozen returns on the same solution. Corpus K is
// createCorpus(); the slice 6 scenes and the other family's scenes run W in their own files.
import { describe, expect, it, vi } from 'vitest';

import { createCorpus } from './fixtures/corpus/createCorpus';
import type { CorpusScene } from './fixtures/corpus/types';
import {
  type FullWalkObservation,
  observeFullWalk,
} from './fixtures/fullWalk/observeFullWalk';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/fullWalk/installFullWalkProbe'));

const corpus = createCorpus();
const observations = new Map<string, Promise<FullWalkObservation>>();

/** Run one scene once with every perturbation; later tests reuse the observation. */
const observe = (scene: CorpusScene) => {
  let observation = observations.get(scene.name);
  if (!observation) {
    observation = observeFullWalk(scene, { perturbs: true });
    observations.set(scene.name, observation);
  }
  return observation;
};

/**
 * Views of K at which each perturbation changed the frozen snapshot, and how many W saw. A member
 * with nothing applied is not judged on K: `defaultDependencies` is empty in every view of K.
 * `flagFacts` turns the frozen walk's first flag evaluation failed (or succeeded when it failed):
 * in a completed Solve the failures must be equal, so W sees it even where the product did not
 * evaluate that flag, which decisions.md "Flags are computed only when what they read changed"
 * allows. Five views of K have flags: scene 5's three and scale context-change's two.
 * `flagSuccesses` removes from the frozen snapshot the first success the product reports, so the
 * success-subset relation must see it; it applies nowhere while the product's Solve records no
 * flag outcome, and its pair moves when it does.
 */
const PERTURBATIONS_SEEN: Readonly<Record<string, { applied: number; seen: number }>> = {
  defaultDependencies: { applied: 0, seen: 0 },
  defaultPlaces: { applied: 73, seen: 73 },
  derivedAdvance: { applied: 25, seen: 25 },
  fields: { applied: 250, seen: 250 },
  flagFacts: { applied: 5, seen: 5 },
  flagSuccesses: { applied: 0, seen: 0 },
  injects: { applied: 6, seen: 6 },
  instancesByPath: { applied: 250, seen: 250 },
  instancesBySlot: { applied: 250, seen: 250 },
  latentDefaultPlaces: { applied: 84, seen: 84 },
  lineageAdvances: { applied: 51, seen: 51 },
  loadProtection: { applied: 2, seen: 2 },
  loadStrategies: { applied: 110, seen: 110 },
  loadTypes: { applied: 110, seen: 110 },
  nextInstance: { applied: 250, seen: 250 },
  order: { applied: 250, seen: 250 },
  resetInteraction: { applied: 3, seen: 3 },
  strategyOpenings: { applied: 2, seen: 2 },
  terminalSources: { applied: 2, seen: 2 },
};

/** Scenes of K that the reversed pair of frames turns red. */
const REVERSED_FRAMES_RED: readonly string[] = [
  'scale leaf-write',
  'scale loop-discovery',
  'scale object-write',
  'scale load',
  'scale load-defaults',
  'scale array-front-insert',
  'scale context-change',
  'scale subtree-reset',
  'scale batch-write',
  'scale commit',
  'scale delivery',
  'facts s2a-alt derived reads ../t',
  'facts s2b y = ../x + 1',
  'facts s2c branch closes to terminal and reopens',
  'facts s3a refused cyclic writes b then a',
  'facts s3a refused cyclic writes a then b',
  'facts s3a refused cyclic writes c, a, b',
  'facts s3b insert at the head of a list',
  'facts s4a virtual group pair',
  'facts s4b fixed-prefix tuple loaded empty',
  'facts s5a -0 over 0 with derived 1 / ../a',
  'facts s5b propertyOrder under a gate',
  'facts s5c formula returning a new Date',
  'facts s7 parent gate adds omitEmpty false and a default',
  'facts x7 the same gate hosted outside',
  'facts x7 the gate on the defaulted child',
  'scene 1 derived object over three children',
  'scene 1 gate adds required x to its host',
  'scene 2 middle property gated off and on',
  "scene 2 properties named '10' and '2'",
  'scene 2 list after insert(0)',
  'scene 2 two injects authored z before a',
  'scene 3 subtree reset',
  'scene 3 batch of two writes',
  'scene 4 tuple loaded empty, /1 written',
  'scene 4 eight nullable items with omitTrailingEmpty',
  'scene 4 virtual pair over a and b',
  'scene 5 flags and a reset predicate in authored order c, a, b',
];

describe('judge W: the product view walk equals the frozen full walk', () => {
  it.each(corpus.map((scene) => [scene.name, scene] as const))(
    '%s',
    async (_, scene) => {
      const { differences, views } = await observe(scene);
      expect(views).toBeGreaterThan(0);
      expect(differences).toEqual([]);
    },
  );

  it('sees each member perturbation wherever it changes the frozen snapshot', async () => {
    const totals: Record<string, { applied: number; seen: number }> = {};
    for (const scene of corpus)
      for (const [name, { applied, seen }] of Object.entries(
        (await observe(scene)).perturbations,
      )) {
        const total = (totals[name] ??= { applied: 0, seen: 0 });
        total.applied += applied;
        total.seen += seen;
      }
    for (const { applied, seen } of Object.values(totals))
      expect(seen).toBe(applied);
    expect(totals).toEqual(PERTURBATIONS_SEEN);
  });

  it('turns red when the frozen walk reverses two frames', async () => {
    const red: string[] = [];
    for (const scene of corpus) {
      const { differences } = await observeFullWalk(scene, {
        mutation: { reverseTwoFrames: true },
      });
      if (differences.length > 0) red.push(scene.name);
    }
    expect(red).toEqual(REVERSED_FRAMES_RED);
  });
});
