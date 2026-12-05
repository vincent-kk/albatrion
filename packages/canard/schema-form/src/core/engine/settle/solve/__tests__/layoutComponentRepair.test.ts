import { beforeEach, expect, it, vi } from 'vitest';

import { patchLayoutComponents } from '../utils/graph/settleLayout/relations/patchLayoutComponents';
import { settleEquations } from '../utils/graph/settleEquations';
import { stronglyConnected } from '../utils/graph/stronglyConnected';
import { makeSolveInput } from './makeSolveInput';

const work = vi.hoisted(() => {
  const induced: number[][] = [];
  return { induced };
});

vi.mock(
  '../utils/graph/settleLayout/relations/inducedComponents',
  async (importOriginal) => {
    const actual = await importOriginal<
      typeof import('../utils/graph/settleLayout/relations/inducedComponents')
    >();
    const inducedComponents: typeof actual.inducedComponents = (
      members,
      edges,
    ) => {
      work.induced.push([...members].sort((left, right) => left - right));
      return actual.inducedComponents(members, edges);
    };
    return { ...actual, inducedComponents };
  },
);

beforeEach(() => {
  work.induced.length = 0;
});

/**
 * Bind independent formulas whose relation can be edited by the test.
 * @param size - Number of distinct authored occurrences
 * @returns Occurrences in authored order
 */
function bindOccurrences(size: number) {
  return settleEquations(
    makeSolveInput(
      {
        type: 'object',
        properties: Object.fromEntries(
          Array.from({ length: size }, (_, index) => [
            'item' + index,
            { type: 'number', controls: { derived: '1' } },
          ]),
        ),
      },
      {},
    ),
    false,
  ).equations;
}

it.each([
  ['a removed occurrence', [[], [0]]],
  ['a deleted internal edge', [[], [0], [1]]],
] as const)('splits a retained component after %s', (_cause, edges) => {
  const equations = bindOccurrences(3);
  const previous = {
    equations,
    edges: [[2], [0], [1]],
    components: [[0, 1, 2]],
  };
  const next = patchLayoutComponents(
    previous,
    equations.slice(0, edges.length),
    edges,
  );
  expect(next.components).toEqual(stronglyConnected(edges));
  expect(next.reverseComponents).toEqual(stronglyConnected(edges, true));
});

it('merges only pieces on the path closed by an inserted edge', () => {
  const equations = bindOccurrences(6);
  const before = [[], [0], [1, 3], [4], [], [0]];
  const after = [[2], ...before.slice(1)];
  const previous = {
    equations,
    edges: before,
    components: stronglyConnected(before),
  };
  const next = patchLayoutComponents(previous, equations, after);
  expect(next.components).toEqual(stronglyConnected(after));
  const reached = work.induced.map((pieces) =>
    pieces
      .flatMap((piece) => previous.components[piece])
      .sort((left, right) => left - right),
  );
  expect(reached).toEqual([[0, 1, 2]]);
});

it('keeps membership when only an external predecessor edge is deleted', () => {
  const equations = bindOccurrences(3);
  const before = [[1, 2], [0], []];
  const after = [[1], [0], []];
  const previous = {
    equations,
    edges: before,
    components: stronglyConnected(before),
  };
  const next = patchLayoutComponents(previous, equations, after);
  expect(next.components).toEqual(stronglyConnected(after));
  expect(work.induced).toEqual([]);
});
