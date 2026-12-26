import { expect, it } from 'vitest';

import { blueprint } from '../compile';

it.each([
  ["/a === '[]' && /g === 1", ['/a', '/g'], ['[]', 1]],
  [String.raw`/a === '\x41' && /im === 1`, ['/a', '/im'], ['A', 1]],
  [
    '(/o)[/k] === 1 && (/v).length === 1',
    ['/o', '/k', '/v'],
    [{ x: 1 }, 'x', 'a'],
  ],
] as const)('keeps absolute operands in %s', (condition, paths, values) => {
  const expressions = blueprint({
    type: 'object',
    properties: {
      target: {
        type: 'number',
        controls: { visible: condition, derived: condition + ' ? 5 : 6' },
      },
    },
  }).expressions;
  expect
    .soft(expressions.map((expression) => expression.dependencies))
    .toEqual([paths, paths]);
  for (const expression of expressions)
    expect
      .soft(expression.evaluate([...values]))
      .toBe(expression.schemaPath.endsWith('/visible') ? true : 5);
});
