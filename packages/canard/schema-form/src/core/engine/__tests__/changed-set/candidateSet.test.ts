// Slice 6 premise pin (design section 3): in every Solve with a held view, every occurrence whose
// reading differs by content from the held one, that entered, or that pushed an advance or changed
// its attachments, is in the candidate set V0 or reached by an S-visit or a frame edge.
import { describe, expect, it, vi } from 'vitest';

import { createCorpus } from './fixtures/corpus/createCorpus';
import type { CorpusScene } from './fixtures/corpus/types';
import {
  type CandidateObservation,
  observeCandidates,
} from './fixtures/fullWalk/observeCandidates';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/fullWalk/installFullWalkProbe'));

const corpus = createCorpus();
const observations = new Map<string, Promise<CandidateObservation>>();

/** Run one scene once; later tests reuse the observation. */
const observe = (scene: CorpusScene) => {
  let observation = observations.get(scene.name);
  if (!observation) {
    observation = observeCandidates(scene);
    observations.set(scene.name, observation);
  }
  return observation;
};

/** Held Solves of K and the occurrences that changed or emitted in them. */
const TOTALS = { heldSolves: 207, changed: 724 };

/** Scenes in which dropping one candidate leaves a change outside the walk. */
const DROPPED_CANDIDATE_RED: readonly string[] = [
  'scale leaf-write',
  'scale loop-discovery',
  'scale object-write',
  'scale load-defaults',
  'scale array-front-insert',
  'scale context-change',
  'scale subtree-reset',
  'scale batch-write',
  'scale commit',
  'scale delivery',
  'facts s2a object default and derived {x:1}',
  'facts s2a-alt derived reads ../t',
  'facts s2b y = ../x + 1',
  'facts s2c branch closes to terminal and reopens',
  'facts s3b insert at the head of a list',
  'facts s4a virtual group pair',
  'facts s4b fixed-prefix tuple loaded empty',
  'facts s4c undeclared keys removed and merged back',
  'facts s4c undeclared keys reordered by overwrite',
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

describe('premise pin: the candidate set covers every change on K', () => {
  it.each(corpus.map((scene) => [scene.name, scene] as const))('%s', async (_, scene) => {
    const { outside, differences } = await observe(scene);
    expect(differences).toEqual([]);
    expect(outside).toEqual([]);
  });

  it('checks every held Solve of K', async () => {
    const totals = { heldSolves: 0, changed: 0 };
    for (const scene of corpus) {
      const { heldSolves, changed } = await observe(scene);
      totals.heldSolves += heldSolves;
      totals.changed += changed;
    }
    expect(totals).toEqual(TOTALS);
  });

  it('turns red when one candidate is dropped', async () => {
    const red: string[] = [];
    for (const scene of corpus)
      if ((await observeCandidates(scene, { dropsCandidate: true })).outside.length > 0)
        red.push(scene.name);
    expect(red).toEqual(DROPPED_CANDIDATE_RED);
  });
});
