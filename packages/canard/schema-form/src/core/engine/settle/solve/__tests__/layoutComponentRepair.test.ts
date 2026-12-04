import { expect, it } from 'vitest';

import { patchLayoutComponents } from '../utils/graph/settleLayout/relations/patchLayoutComponents';
import { settleEquations } from '../utils/graph/settleEquations';
import { stronglyConnected } from '../utils/graph/stronglyConnected';
import { makeSolveInput } from './makeSolveInput';

it.each([
  ['a removed occurrence', [[], [0]]],
  ['a deleted internal edge', [[], [0], [1]]],
] as const)('splits a retained component after %s', (_cause, edges) => {
  const { equations } = settleEquations(
    makeSolveInput(
      {
        type: 'object',
        properties: {
          a: { type: 'number', controls: { derived: '1' } },
          b: { type: 'number', controls: { derived: '2' } },
          c: { type: 'number', controls: { derived: '3' } },
        },
      },
      {},
    ),
    false,
  );
  const previous = { equations, edges: [[2], [0], [1]], components: [[0, 1, 2]] };
  const next = patchLayoutComponents(previous, equations.slice(0, edges.length), edges);
  expect(next.components).toEqual(stronglyConnected(edges));
  expect(next.reverseComponents).toEqual(stronglyConnected(edges, true));
});
