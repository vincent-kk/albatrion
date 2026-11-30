import { expect, it } from 'vitest';

import { observeBoundaryScene } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/observeBoundaryScene';
import { runSceneSteps } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/runSceneSteps';
import { FormErrorCode } from '@/schema-form/errors';

import { catalogue } from '../scene-comparison/catalogue';

it('reports the engine reading for an active recursive child', async () => {
  const { observation } = await runSceneSteps(
    {
      id: 'active-recursive-child',
      origin: 'An unconditional admission at a recursive edge',
      schema: {
        $defs: {
          L: {
            type: 'object',
            properties: {
              next: { $ref: '#/$defs/L', controls: { active: true } },
            },
          },
        },
        $ref: '#/$defs/L',
      },
      load: {},
      steps: [],
      modes: ['sequential'],
      probes: ['budget', 'thrown', 'reports', 'status', 'find /next'],
    },
    false,
  );
  expect(observation).toEqual({
    budget: 'materialize',
    thrown: ['load ' + FormErrorCode.RecursiveShapeDiverged],
    reports: ['error ' + FormErrorCode.RecursiveShapeDiverged + ' load'],
    status: 'degraded',
    'find /next': true,
  });
});

it.each([
  ['derived-order/chain-through-an-aliased-template', { 'value /t': 10 }],
  [
    'requirements/deferred-rule-stops-recursive-defaults',
    { 'value /stop': true, 'find /child': false, thrown: [] },
  ],
  [
    'requirements/recursive-child-whose-default-opens-the-next-child',
    {
      budget: 'materialize',
      thrown: ['load ' + FormErrorCode.RecursiveShapeDiverged],
    },
  ],
])('reads the aliased or recursive declaration in %s', async (id, readings) => {
  const entry = catalogue.find(({ scene }) => scene.id === id);
  if (!entry) throw new Error('Missing scene ' + id);
  const observed = await observeBoundaryScene(entry.scene);
  expect(observed.sequential).toMatchObject(readings);
});
