import { expect, it } from 'vitest';

import type { Equation } from '../types/equation';
import { EquationTable } from '../utils/graph/settleLayout/relations/EquationTable';
import type { LayoutRelation } from '../utils/graph/settleLayout/relations/layoutRelation';
import { patchLayoutRelation } from '../utils/graph/settleLayout/relations/patchLayoutRelation';
import { settleEquations } from '../utils/graph/settleEquations';
import { makeSolveInput } from './makeSolveInput';

it('replaces an earlier edge when a retained reader changes its bound input', () => {
  const { root, equations } = settleEquations(
    makeSolveInput(
      {
        type: 'object',
        properties: {
          a: { type: 'number', controls: { derived: '1' } },
          b: { type: 'number', controls: { derived: '../a' } },
          c: { type: 'number', controls: { derived: '2' } },
        },
      },
      {},
    ),
    false,
  );
  const [first, reader, last] = equations;
  if (reader.kind !== 'derived') throw new Error('Expected a derived reader');
  const previous: LayoutRelation = {
    ...patchLayoutRelation(undefined, equations, root, [], undefined),
    frames: [],
    hasGates: false,
    hasLoadIncidences: false,
    equations,
    occurrences: new EquationTable(equations),
    trimmed: [],
    componentOrder: [0, 1, 2],
    components: [[0], [1], [2]],
    reverseComponents: [[2], [0], [1]],
  };
  expect(previous.edges).toEqual([[], [0], []]);
  const moved: Equation = {
    ...reader,
    rule: { ...reader.rule, reads: ['/c'] },
  };
  const current = patchLayoutRelation(
    previous,
    [first, moved, last],
    root,
    [],
    undefined,
  );
  expect(current.readerIds).toEqual(previous.readerIds);
  expect(current.edges).toEqual([[], [2], []]);
  expect(current.readers).toEqual([[], [], [1]]);
});

it('shares the two adjacency views when every row is empty', () => {
  const { root, equations } = settleEquations(
    makeSolveInput({ type: 'number', controls: { derived: '1' } }, 0),
    false,
  );
  const relation = patchLayoutRelation(undefined, equations, root, [], undefined);
  expect(relation.edges).toEqual([[]]);
  expect(relation.edges).toBe(relation.readers);
});
