// Design 4 section 5 scene m: the fixed point inside an operation. After every Solve of corpus K
// that held something, the same input with nothing held gives the same readings, member by
// member; an opening scope with a formula inside is added. Scene 3 compares only after commit.
import { describe, expect, it, vi } from 'vitest';

import { createCorpus } from './fixtures/corpus/createCorpus';
import { mountForm } from './fixtures/corpus/mountForm';
import type { CorpusScene } from './fixtures/corpus/types';
import { writeAt } from './fixtures/corpus/writeAt';
import {
  type SolveFixedPointObservation,
  observeSolveFixedPoint,
} from './fixtures/fixedPoint/observeSolveFixedPoint';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/probe/installEngineProbe'));

/** A host that reopens around a formula, between two plain fields. */
const openingScope: CorpusScene = {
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
const REFUTATIONS: Readonly<Record<string, readonly string[]>> = {};

const scenes = [...createCorpus(), openingScope];
const observations = new Map<string, Promise<SolveFixedPointObservation>>();

/** Run one scene once; later tests reuse its observation. */
const observe = (scene: CorpusScene) => {
  let observation = observations.get(scene.name);
  if (!observation) {
    observation = observeSolveFixedPoint(scene);
    observations.set(scene.name, observation);
  }
  return observation;
};

describe('each Solve against the same input with nothing held', () => {
  for (const scene of scenes) {
    const refuted = REFUTATIONS[scene.name];
    it(`${refuted ? 'refutes design 4: a held Solve differs from an unheld one in' : 'every held Solve equals the unheld Solve in'} ${scene.name}`, async () => {
      expect((await observe(scene)).differences).toEqual(refuted ?? []);
    });
  }
});

it('compares the Solves of every scene', async () => {
  let solves = 0;
  for (const scene of scenes) solves += (await observe(scene)).solves;
  expect(solves).toBe(254);
});
