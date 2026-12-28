import { expect, it } from 'vitest';

import { rebuildAnswerForm } from './fixtures/rebuildAnswerForm';

const next = { $ref: '#/$defs/node' };
const number = { type: 'number' };

it('requires a cell for the suffix that has no declared child in a repeated parent', () => {
  const rows = { type: 'array', items: next };
  const result = rebuildAnswerForm({
    name: 'undeclared in the inner parent',
    schema: {
      type: 'object',
      properties: { r: { type: 'array', items: number }, rows },
      $defs: {
        node: {
          type: 'object',
          properties: {
            v: number,
            rows,
            d: { ...number, controls: { derived: '../../../r/0 + 1' } },
          },
        },
      },
    },
    initial: { r: [1], rows: [{ v: 1, r: [5], rows: [{ v: 2 }] }] },
    steps: [],
    reads: [],
  });
  expect(result, result.differences.join('\n')).toEqual({
    inputs: 1,
    differences: [],
  });
});

/** A shell that readers may name directly or cross on their way to a row. */
const node = {
  type: ['object', 'null'],
  properties: { x: number, r: { type: 'array', items: number }, next },
};

it('tracks the current supplier after a row moves below a recursive property', () => {
  const result = rebuildAnswerForm({
    name: 'recursive/row-inserted-before',
    schema: {
      type: 'object',
      properties: {
        branch: next,
        d: { ...number, controls: { derived: '/branch/next/r/0 + 1' } },
      },
      $defs: { node },
    },
    initial: { branch: { next: { r: [1, 2], next: null } } },
    steps: [{ insert: [['branch', 'next', 'r'], 0, 3] }],
    reads: [],
  });
  expect(result, result.differences.join('\n')).toEqual({
    inputs: 2,
    differences: [],
  });
});

it('keeps the readers of the whole shell after the property opens', () => {
  const result = rebuildAnswerForm({
    name: 'recursive-property-read-whole',
    schema: {
      type: 'object',
      properties: {
        top: next,
        seen: { ...number, controls: { derived: '((/top/next) || {}).x' } },
      },
      $defs: { node },
    },
    initial: { top: { next: { x: 2, next: null } } },
    steps: [{ set: [['top', 'next', 'x'], 8] }],
    reads: [],
  });
  expect(result, result.differences.join('\n')).toEqual({
    inputs: 2,
    differences: [],
  });
});
