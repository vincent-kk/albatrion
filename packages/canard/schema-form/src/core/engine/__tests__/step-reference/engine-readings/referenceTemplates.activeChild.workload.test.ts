import { expect, it } from 'vitest';

import { runSceneSteps } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/runSceneSteps';
import { FormErrorCode } from '@/schema-form/errors';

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
    thrown: ['load ' + FormErrorCode.BudgetExceeded],
    reports: ['error ' + FormErrorCode.BudgetExceeded + ' load'],
    status: 'degraded',
    'find /next': true,
  });
});
