import { expect, it } from 'vitest';

import { rebuildAnswerForm } from './fixtures/rebuildAnswerForm';

const next = { $ref: '#/$defs/node' };
const number = { type: 'number' };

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
