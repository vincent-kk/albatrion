import { expect, it } from 'vitest';

import { observeBoundaryScene } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/observeBoundaryScene';
import { FormErrorCode } from '@/schema-form/errors';

import { catalogue } from '../scene-comparison/catalogue';

it.each([
  // The first formula runs a wave before its reader, which then sees its input change.
  ['derived-order/chain-through-an-aliased-template', { 'value /t': 10 }],
  [
    'requirements/deferred-rule-stops-recursive-defaults',
    { 'value /stop': true, 'find /child': false, thrown: [] },
  ],
  [
    'requirements/recursive-child-whose-default-opens-the-next-child',
    {
      budget: 'structure',
      thrown: ['load ' + FormErrorCode.BudgetExceeded],
    },
  ],
])('reads the aliased or recursive declaration in %s', async (id, readings) => {
  const entry = catalogue.find(({ scene }) => scene.id === id);
  if (!entry) throw new Error('Missing scene ' + id);
  const observed = await observeBoundaryScene(entry.scene);
  expect(observed.sequential).toMatchObject(readings);
});
