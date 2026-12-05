import { expect, it } from 'vitest';

import { settleEquations } from '../utils/graph/settleEquations';
import { readStoredView } from './fixtures/frozenSolve/utils/selection/readStoredView';
import { makeSolveInput } from './makeSolveInput';

it('filters a terminal payload in the frozen solver even when the product layout is unavailable', () => {
  const value = { nested: { list: ['excluded', 'present'] } };
  const input = makeSolveInput(
    {
      type: 'object',
      options: { terminal: true },
      properties: { nested: { $ref: '#/$defs/branch' } },
      $defs: {
        branch: {
          type: 'object',
          properties: {
            list: {
              type: 'array',
              prefixItems: [
                { type: 'string', controls: { derived: '"first"' } },
                { type: 'string' },
              ],
            },
          },
        },
      },
    },
    value,
  );
  const { root } = settleEquations(input, false);
  const poisoned = {
    ...input.blueprint.root,
    readOpaqueSourceLayout() {
      throw new Error('Product opaque-layout access from the frozen solver');
    },
  };
  expect(
    readStoredView(
      { ...input, blueprint: { ...input.blueprint, root: poisoned } },
      { ...root, template: poisoned },
    ),
  ).toStrictEqual({ nested: { list: [undefined, 'present'] } });
});
