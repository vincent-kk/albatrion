import { expect, it } from 'vitest';

import { openAnswerForm } from '@/schema-form/core/engine/__tests__/fixtures/openAnswerForm';

const number = { type: 'number' };
const mixed = {
  type: ['object', 'array'],
  properties: { k: number },
  items: number,
};
const node = { $ref: '#/$defs/node' };
const rows = { type: 'array', items: node };
const nested = { type: 'array', items: mixed };

it.each([
  ['property region', node, { u: mixed, n: node }],
  ['row region', rows, { u: mixed, n: rows }],
  ['list under a property region', node, { u: nested, n: node }],
  ['list under a row region', rows, { u: nested, n: rows }],
] as const)('refuses a mixed field in a %s before it can change shape', (name, b, properties) => {
  const root = openAnswerForm({
    name,
    schema: {
      type: 'object',
      properties: { b },
      $defs: { node: { type: ['object', 'null'], properties } },
    },
    initial: {},
    steps: [],
    reads: [],
  });
  expect(typeof root === 'string' ? root : 'opened').toBe('array');
});

it('admits the same mixed field beside a recursive region', () => {
  const root = openAnswerForm({
    name: 'beside the region',
    schema: {
      type: 'object',
      properties: { b: node, u: mixed },
      $defs: { node: { type: ['object', 'null'], properties: { n: node } } },
    },
    initial: { u: { k: 4 } },
    steps: [],
    reads: [],
  });
  expect(typeof root === 'string' ? root : 'opened').toBe('opened');
});
