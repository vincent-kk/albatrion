import { expect, it } from 'vitest';

import { blueprint } from '../compile';

it.each([
  ['/a[0] /* [ */ === 1 && /g === 1', ['/a[0]', '/g'], [1, 1]],
  ['/a[0] in /g', ['/a[0]', '/g'], ['key', { key: true }]],
  [String.raw`/a && ['\'', 'ok'].includes(/g)`, ['/a', '/g'], [true, 'ok']],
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

it.each([
  [String.raw`/^Room \d+$/.test(/x)`, 'Room 42'],
  [String.raw`(/x).match(/^\d{3} \d{4}$/) !== null`, '123 4567'],
  [String.raw`(/x).replace(/^\w+ - \d+$/, 'hit') === 'hit'`, 'code - 7'],
  ['/[0-9] kg/.test(/x)', '5 kg'],
  ['(/x).match(/ab [cd]+/) !== null', 'ab c'],
  ["(/x).replace(/^[a-z] - [0-9]$/, 'hit') === 'hit'", 'a - 1'],
  ['/^a b$/.test(/x)', 'a b'],
  [String.raw`/^A = \d$/.test(/x)`, 'A = 2'],
  [String.raw`/^can't \d+$/.test(/x)`, "can't 2"],
])(
  'keeps the spaced pattern in %s beside absolute paths',
  (condition, value) => {
    const [expression] = blueprint({
      type: 'string',
      controls: { visible: '/s === 1 && ' + condition + ' && /g === 1' },
    }).expressions;
    expect(expression.dependencies).toEqual(['/s', '/x', '/g']);
    expect(expression.evaluate([1, value, 1])).toBe(true);
    expect(expression.evaluate([1, 'miss', 1])).toBe(false);
  },
);
