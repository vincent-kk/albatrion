// Design 4 section 5 scene h: the inactive listing. After each operation of corpus K, count the
// stored sources that are not live (expected 0 on the scale rows), and pin the order of
// inactiveValues for two sources retained in different operations.
import { describe, expect, it, vi } from 'vitest';

import { createCorpus } from './fixtures/corpus/createCorpus';
import { mountForm } from './fixtures/corpus/mountForm';
import { requireAt } from './fixtures/corpus/writeAt';
import { observeInactiveSources } from './fixtures/inactive/observeInactiveSources';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/probe/installEngineProbe'));

/** Operations that leave stored sources which are not live, with their count, by scene. */
const STORED_NOT_LIVE: Readonly<Record<string, readonly string[]>> = {
  'facts x7 the gate on the defaulted child': ['load: 1', '2 /p/x <- 0: 1'],
  'scene 2 middle property gated off and on': ['1 /on <- false: 1'],
};

describe('stored sources that are not live after each operation', () => {
  for (const scene of createCorpus())
    it(`${scene.name.startsWith('scale ') ? 'none on the scale row' : 'pins the count in'} ${scene.name}`, async () => {
      expect(await observeInactiveSources(scene)).toEqual(
        STORED_NOT_LIVE[scene.name] ?? [],
      );
    });
});

it('pins the order of inactiveValues for sources retained in different operations', async () => {
  const root = mountForm(
    {
      type: 'object',
      properties: {
        showA: { type: 'boolean' },
        showB: { type: 'boolean' },
        a: { type: 'string', controls: { active: '../showA' } },
        b: { type: 'string', controls: { active: '../showB' } },
      },
    },
    { showA: true, showB: true, a: 'a', b: 'b' },
  );
  const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
  const listing = () =>
    (Reflect.get(root, 'inactiveValues') as readonly { path: string }[]).map(
      ({ path }) => path,
    );
  await tick();
  requireAt(root, '/showB').setValue(false);
  await tick();
  const afterB = listing();
  requireAt(root, '/showA').setValue(false);
  await tick();
  // `b` is retained first, yet the listing follows the insertion order of state.sources.
  expect({ afterB, afterBoth: listing() }).toEqual({
    afterB: ['/b'],
    afterBoth: ['/a', '/b'],
  });
});
