import { expect, it, vi } from 'vitest';

import type { BlueprintExpression } from '@/schema-form/core/engine/structures/blueprint';

import type { BuildScope } from '../../types/buildScope';
import { buildExpression } from '../buildGraphInput/buildExpression';

/** A condition in each row that asks the length of the list would copy the list once for each row. */
it('hands an expression that only reads to the calculation as it is', () => {
  const evaluate = vi.fn();
  const expression: BlueprintExpression = {
    schemaPath: '#',
    dependencies: ['/list'],
    evaluate,
  };
  const scope = { expressionInputs: new Map() } as unknown as BuildScope;
  expect(buildExpression(scope, expression).evaluate).toBe(evaluate);
  const list = [2, 1];
  buildExpression(scope, {
    ...expression,
    mayWriteArguments: true,
  }).evaluate([list]);
  expect(evaluate.mock.calls[0][0][0]).toEqual(list);
  expect(evaluate.mock.calls[0][0][0]).not.toBe(list);
});
