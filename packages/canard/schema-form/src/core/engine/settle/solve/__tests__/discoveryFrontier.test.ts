import { expect, it } from 'vitest';

import type { ProjectedField } from '../types/projectedField';
import { settleEquations } from '../utils/graph/settleEquations';
import { ChildFrontier, readChildFrontier } from '../utils/projection/discovery/childFrontier';
import { indexDiscoveryFrontier } from '../utils/projection/discovery/indexDiscoveryFrontier';
import { visitDiscoveryFrontier } from '../utils/projection/discovery/visitDiscoveryFrontier';
import { makeSolveInput } from './makeSolveInput';

it('keeps discovery through the alternate children of a closing projection', () => {
  const { root } = settleEquations(
    makeSolveInput(
      {
        type: 'object',
        properties: {
          rows: {
            type: 'array',
            items: { type: 'number' },
            options: { omitTrailingEmpty: true },
          },
        },
      },
      { rows: [] },
    ),
    false,
  );
  const rows = root.children[0];
  if (!rows?.array) throw new Error('Expected projected array information');
  const demand: ProjectedField = {
    ...rows,
    array: { ...rows.array, boundLength: 0, requestedLength: 1 },
  };
  const closing: ProjectedField = {
    ...root,
    isClosing: true,
    children: [],
    equationChildren: [demand],
  };
  indexDiscoveryFrontier(demand);
  indexDiscoveryFrontier(closing);
  expect(
    [...visitDiscoveryFrontier(closing, 'arrays')].map(({ pointer }) => pointer),
  ).toEqual(['', '/rows']);
  expect([...visitDiscoveryFrontier(closing, 'trimmed')]).toEqual([]);
});

it('keeps physical discovery evidence off a separately supplied virtual tuple', () => {
  const { root } = settleEquations(makeSolveInput(
    { type: 'array', items: { type: 'number' } }, [],
  ), false);
  if (!root.array) throw new Error('Expected the positional root');
  const field: ProjectedField = {
    ...root,
    template: { ...root.template, fields: ['member'] },
    array: { ...root.array, requestedLength: 1, boundLength: 0 },
  };
  indexDiscoveryFrontier(field);
  expect(readChildFrontier(field, false) & ChildFrontier.Array).toBe(ChildFrontier.Array);
  expect(readChildFrontier(field, true)).toBe(ChildFrontier.VirtualTuple);
});
