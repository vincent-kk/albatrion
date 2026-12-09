// Installed by Vitest in the scale-table test worker before the source fixture loads.
import { vi } from 'vitest';

import { measurement } from './counts';
import { observeSourceLookups } from './observeSourceLookups';

vi.mock('../../../../settle/solve', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../../../../settle/solve')>();
  const solve: typeof actual.solve = (input) => {
    const counts = measurement.current;
    if (!counts) return actual.solve(input);
    counts.solves++;
    const bindings = counts.coldProjectionBindings;
    const layouts = counts.discoveryLayouts;
    const solvedFields = counts.solvedViewFieldVisits;
    const projectedNodes = counts.projectedNodesVisited;
    const componentEntries = counts.componentEntriesVisited;
    measurement.isSolving = true;
    try {
      return actual.solve({
        ...input,
        sources: observeSourceLookups(input.sources),
        callerSources:
          input.callerSources && observeSourceLookups(input.callerSources),
      });
    } finally {
      counts.maxDiscoveryLayoutsPerSolve = Math.max(
        counts.maxDiscoveryLayoutsPerSolve,
        counts.discoveryLayouts - layouts,
      );
      counts.maxSolvedViewFieldVisitsPerSolve = Math.max(
        counts.maxSolvedViewFieldVisitsPerSolve,
        counts.solvedViewFieldVisits - solvedFields,
      );
      counts.maxFieldsBoundPerSolve = Math.max(
        counts.maxFieldsBoundPerSolve,
        counts.coldProjectionBindings - bindings,
      );
      counts.maxProjectedNodesVisitedPerSolve = Math.max(
        counts.maxProjectedNodesVisitedPerSolve,
        counts.projectedNodesVisited - projectedNodes,
      );
      counts.maxComponentEntriesVisitedPerSolve = Math.max(
        counts.maxComponentEntriesVisitedPerSolve,
        counts.componentEntriesVisited - componentEntries,
      );
      measurement.isSolving = false;
    }
  };
  return { ...actual, solve };
});

vi.mock(
  '../../../../settle/solve/utils/source/bindSelectedSource',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../settle/solve/utils/source/bindSelectedSource')
      >();
    const bindSelectedSource: typeof actual.bindSelectedSource = (...args) => {
      if (measurement.current && measurement.isBindingInitialProjection)
        measurement.current.coldProjectionBindings++;
      const binding = actual.bindSelectedSource(...args);
      if (!measurement.isSolving || binding.sources === args[4]) return binding;
      return { ...binding, sources: observeSourceLookups(binding.sources) };
    };
    return { ...actual, bindSelectedSource };
  },
);

vi.mock(
  '../../../../blueprint/compileBlueprintExpressions',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../blueprint/compileBlueprintExpressions')
      >();
    const compileBlueprintExpressions: typeof actual.compileBlueprintExpressions =
      (context) =>
        actual.compileBlueprintExpressions(context).map((expression) => {
          const descriptors = Object.getOwnPropertyDescriptors(expression);
          const evaluate: typeof expression.evaluate = (...args) => {
            if (measurement.current) measurement.current.equationEvaluations++;
            return expression.evaluate(...args);
          };
          return Object.freeze(
            Object.defineProperties(
              {},
              {
                ...descriptors,
                evaluate: { ...descriptors.evaluate, value: evaluate },
              },
            ),
          ) as typeof expression;
        });
    return { ...actual, compileBlueprintExpressions };
  },
);

vi.mock(
  '../../../../settle/solve/utils/selection/evaluateCondition',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../settle/solve/utils/selection/evaluateCondition')
      >();
    const evaluateCondition: typeof actual.evaluateCondition = (...args) => {
      const result = actual.evaluateCondition(...args);
      const [, { expression, gate }, , , requireProof] = args;
      if (
        measurement.current &&
        result &&
        !requireProof &&
        (!expression || gate.kind === 'if' || gate.kind === 'discriminator')
      )
        measurement.current.equationEvaluations++;
      return result;
    };
    return { ...actual, evaluateCondition };
  },
);

vi.mock(
  '../../../../settle/solve/utils/view/takeProjectedReading',
  async (importOriginal) => {
    const actual = await importOriginal<{
      takeProjectedReading: <Frame>(pending: Frame[]) => Frame | undefined;
    }>();
    const takeProjectedReading: typeof actual.takeProjectedReading = (pending) => {
      const field = actual.takeProjectedReading(pending);
      if (field !== undefined && measurement.current)
        measurement.current.solvedViewFieldVisits++;
      return field;
    };
    return { ...actual, takeProjectedReading };
  },
);
