import { it } from 'vitest';

import { compareBranchUnionSequence } from './fixtures/compareBranchUnionSequence';

it('reevaluates the children of a union declared inside another union', () => {
  compareBranchUnionSequence(
    {
      type: ['object', 'string'],
      properties: {
        inner: {
          type: ['object', 'number'],
          properties: { b: { type: 'string' } },
        },
      },
    },
    [
      { kind: 'load', value: { inner: { b: 'loaded' } } },
      { path: '/inner', value: 3 },
      { path: '/inner', value: { b: 'returned' } },
      { path: '', value: 'outer scalar' },
      { path: '', value: { inner: { b: 'supplied' } } },
    ],
  );
});

it('moves object and scalar union items together with their separate sources', () => {
  compareBranchUnionSequence(
    {
      type: 'array',
      items: {
        type: ['object', 'string'],
        properties: { b: { type: 'string' } },
      },
    },
    [
      { kind: 'load', value: [{ b: 'retained' }, 'scalar'] },
      { kind: 'insert', path: '', index: 0, value: 'inserted' },
      { kind: 'remove', path: '', index: 0 },
      { kind: 'remove', path: '', index: 0 },
      { kind: 'insert', path: '', index: 1, value: { b: 'new' } },
    ],
  );
});

it('applies virtual group writes to a member of the admitted union object', () => {
  compareBranchUnionSequence(
    {
      type: ['object', 'array'],
      items: { type: 'number' },
      properties: { a: { type: 'string' } },
      options: { virtual: { group: { fields: ['a'] } } },
    },
    [
      { kind: 'load', value: { a: 'loaded' } },
      { path: '/group', value: ['from group'] },
      { path: '', value: [1] },
      { path: '', value: {} },
      { path: '/group', value: ['from returned group'] },
    ],
  );
});
