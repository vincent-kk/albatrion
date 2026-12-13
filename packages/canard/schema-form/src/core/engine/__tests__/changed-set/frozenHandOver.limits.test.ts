// D139: the frozen view of judge W was frozen against gate and formula equations, so the harness
// hands it the product's solution without its flag equations. This judge fails if the frozen view
// receives a flag equation, and shows the product's solution held some to remove.
import { expect, it, vi } from 'vitest';

import { createCorpus } from './fixtures/corpus/createCorpus';
import { createFlagReadingScenes } from './fixtures/flags/createFlagReadingScenes';
import { observeFullWalk } from './fixtures/fullWalk/observeFullWalk';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/fullWalk/installFullWalkProbe'));

it('hands the frozen view no flag equation, on K and the flag scenes', async () => {
  let productFlags = 0;
  const frozenFlags: string[] = [];
  for (const scene of [...createCorpus(), ...Object.values(createFlagReadingScenes())])
    await observeFullWalk(scene, {
      inspect: (call, label) => {
        productFlags += call.solution.defaultGraph.equations.filter(({ kind }) => kind === 'flag').length;
        const handed = call.frozenSolution;
        if (!handed) throw new Error(`${scene.name} ${label}: no hand-over recorded`);
        for (const equation of [...handed.equations, ...handed.defaultGraph.equations, ...handed.exhausted])
          if (String(equation.kind) === 'flag') frozenFlags.push(`${scene.name} ${label}`);
      },
    });
  expect(frozenFlags).toEqual([]);
  expect(productFlags).toBeGreaterThan(0);
}, 120_000);
