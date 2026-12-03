// Vitest intercepts the graph boundaries of every discovered Solve layout.
import { expect, vi } from 'vitest';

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

vi.mock('../../../utils/graph/collectEquations', async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import('../../../utils/graph/collectEquations')
    >();
  const collectEquations: typeof actual.collectEquations = (...args) => {
    const received = actual.collectEquations(...args);
    if (!graphObservation.failure)
      try {
        expect(received, 'ordered bound occurrences').toEqual(
          generalCollectEquations(...args),
        );
      } catch (error) {
        graphObservation.failure = error;
      }
    const ranks = new Set(received.map(({ rule }) => rule.declaration.id));
    if (ranks.size < received.length) graphObservation.repeatedBindings++;
    return received;
  };
  return { ...actual, collectEquations };
});

vi.mock('../../../utils/graph/equationDependencies', async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import('../../../utils/graph/equationDependencies')
    >();
  const equationDependencies: typeof actual.equationDependencies = (
    ...args
  ) => {
    const received = actual.equationDependencies(...args);
    graphObservation.layouts++;
    if (received.some((row, reader) => row.includes(reader)))
      graphObservation.selfEdges++;
    if (!graphObservation.failure)
      try {
        expect(received, 'ordered reader-to-writer edges').toEqual(
          generalEquationDependencies(...args),
        );
        graphObservation.reverseRegistration = true;
        try {
          expect(
            actual.equationDependencies(...args),
            'edges after reversing registration without changing occurrence ordinals',
          ).toEqual(received);
        } finally {
          graphObservation.reverseRegistration = false;
        }
        graphObservation.inspect?.(args[0], received);
      } catch (error) {
        graphObservation.failure = error;
      }
    return received;
  };
  return { ...actual, equationDependencies };
});

vi.mock('../../../utils/graph/stronglyConnected', async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import('../../../utils/graph/stronglyConnected')
    >();
  const stronglyConnected: typeof actual.stronglyConnected = (
    edges,
    reverse,
  ) => {
    const received = actual.stronglyConnected(edges, reverse);
    if (!graphObservation.failure)
      try {
        const expected = generalStronglyConnected(edges, reverse);
        expect(received, 'ordered strongly connected components').toEqual(
          expected,
        );
        expect(condensation(received, edges), 'component dependencies').toEqual(
          condensation(expected, edges),
        );
        expect(
          actual.stronglyConnected(edges, !reverse),
          'reverse independent traversal',
        ).toEqual(generalStronglyConnected(edges, !reverse));
      } catch (error) {
        graphObservation.failure = error;
      }
    return received;
  };
  return { ...actual, stronglyConnected };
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
      if (!graphObservation.reverseRegistration)
        graphObservation.inspectIndex?.(index);
      return index;
    };
    return { ...actual, indexEquationReads };
  },
);
