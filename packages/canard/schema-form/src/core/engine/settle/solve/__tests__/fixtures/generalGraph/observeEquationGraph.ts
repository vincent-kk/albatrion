// Vitest intercepts the graph boundaries of every discovered Solve layout.
import { expect, vi } from 'vitest';

import { patchLayoutRelation } from '../../../utils/graph/settleLayout/relations/patchLayoutRelation';

import { readFrozenGraph } from '../readFrozenEquations';
import { condensation } from './condensation';
import { generalCollectEquations } from './generalCollectEquations';
import { generalEquationDependencies } from './generalEquationDependencies';
import { generalStronglyConnected } from './generalStronglyConnected';
import { graphObservation } from './graphObservation';

vi.mock('../../../solve', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../solve')>();
  const solve: typeof actual.solve = (...args) => {
    graphObservation.solves++;
    const before = graphObservation.layouts;
    const result = actual.solve(...args);
    if (graphObservation.layouts > before + 1)
      graphObservation.discoveryRestarts++;
    return result;
  };
  return { ...actual, solve };
});

vi.mock('../../../utils/graph/settleLayout/resolveLayoutGraph', async (importOriginal) => {
  const actual = await importOriginal<
    typeof import('../../../utils/graph/settleLayout/resolveLayoutGraph')
  >();
  const resolveLayoutGraph: typeof actual.resolveLayoutGraph = (...args) => {
    const [state, layout] = args;
    const received = actual.resolveLayoutGraph(...args);
    const { equations, edges, trimmed, components, reverseComponents } = received;
    graphObservation.layouts++;
    if (edges.some((row, reader) => row.includes(reader)))
      graphObservation.selfEdges++;
    const ranks = new Set(equations.map(({ rule }) => rule.declaration.id));
    if (ranks.size < equations.length) graphObservation.repeatedBindings++;
    const frozen = readFrozenGraph({ equations, edges });
    if (!graphObservation.failure)
      try {
        expect(frozen.equations, 'ordered bound occurrences').toEqual(
          generalCollectEquations(state, layout),
        );
        expect(frozen.edges, 'ordered reader-to-writer edges').toEqual(
          generalEquationDependencies(frozen.equations, layout, trimmed, state.input.load),
        );
        const expected = generalStronglyConnected(edges, false);
        expect(components, 'ordered strongly connected components').toEqual(expected);
        expect(condensation(components, edges), 'component dependencies').toEqual(
          condensation(expected, edges),
        );
        expect(reverseComponents, 'reverse independent traversal').toEqual(
          generalStronglyConnected(edges, true),
        );
        graphObservation.reverseRegistration = true;
        try {
          expect(
            patchLayoutRelation(undefined, equations, layout, trimmed, state.input.load).edges,
            'edges after reversing registration without changing occurrence ordinals',
          ).toEqual(edges);
        } finally {
          graphObservation.reverseRegistration = false;
        }
        graphObservation.inspect?.(frozen.equations, frozen.edges);
        graphObservation.inspectIndex?.(received.index);
      } catch (error) {
        graphObservation.failure = error;
      }
    return received;
  };
  return { ...actual, resolveLayoutGraph };
});

vi.mock(
  '../../../utils/graph/equationDependencies/indexEquationReads',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../utils/graph/equationDependencies/indexEquationReads')
      >();
    const indexEquationReads: typeof actual.indexEquationReads = (
      equations,
      ...inputs
    ) => {
      const index = actual.indexEquationReads(
        graphObservation.reverseRegistration
          ? [...equations].reverse()
          : equations,
        ...inputs,
      );
      return index;
    };
    return { ...actual, indexEquationReads };
  },
);
