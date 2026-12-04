// Vitest interposes both arms at the same layout, component and read boundaries.
import { vi } from 'vitest';

import { calculateSolution as calculateFrozenSolution } from '../frozenSolve/utils/graph/calculateSolution';
import { applyEquation as applyFrozenEquation } from '../frozenSolve/utils/graph/applyEquation';
import { readEquationInputs as readFrozenInputs } from '../frozenSolve/utils/graph/readEquationInputs';
import { settleEquations } from '../../../utils/graph/settleEquations';
import { generalGrowArrayLayout } from '../generalSchedule/generalGrowArrayLayout';
import { generalGrowRecursiveLayout } from '../generalSchedule/generalGrowRecursiveLayout';
import { generalCollectTrimmedArrays } from '../generalSchedule/generalCollectTrimmedArrays';
import { generalProjectField } from './generalProjectField';
import { generalSettleComponent } from './generalSettleComponent';
import { projectionObservation } from './projectionObservation';

vi.mock('../../../solve', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../solve')>();
  const solve: typeof actual.solve = (...args) => {
    projectionObservation.solves++;
    return projectionObservation.frozen
      ? calculateFrozenSolution(
          args[0],
          false,
          settleEquations,
        )
      : actual.solve(...args);
  };
  return { ...actual, solve };
});

vi.mock('../../../utils/projection/projectField', async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import('../../../utils/projection/projectField')
    >();
  const projectField: typeof actual.projectField = (...args) =>
    projectionObservation.frozen
      ? generalProjectField(...args)
      : actual.projectField(...args);
  return { ...actual, projectField };
});

vi.mock('../../../utils/graph/settleComponent', async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import('../../../utils/graph/settleComponent')
    >();
  const settleComponent: typeof actual.settleComponent = (...args) =>
    projectionObservation.frozen
      ? generalSettleComponent(args[0], args[1], args[2], args[3])
      : actual.settleComponent(...args);
  return { ...actual, settleComponent };
});

vi.mock('../../../utils/graph/settleLayout', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../../../utils/graph/settleLayout')>();
  const settleLayout: typeof actual.settleLayout = (...args) => {
    const result = actual.settleLayout(...args);
    projectionObservation.read?.('complete layout', result.root, projectionObservation.frozen ? undefined : result.computed);
    projectionObservation.inspectLayout?.(result);
    return result;
  };
  return { ...actual, settleLayout };
});

vi.mock('../../../utils/graph/readEquationInputs', async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import('../../../utils/graph/readEquationInputs')
    >();
  const readEquationInputs: typeof actual.readEquationInputs = (
    state,
    equation,
    root,
  ) => {
    if (projectionObservation.frozen) return readFrozenInputs(state, equation, root);
    projectionObservation.read?.('loop: ' + equation.rule.key, root, state.computed);
    return actual.readEquationInputs(state, equation, root);
  };
  return { ...actual, readEquationInputs };
});

vi.mock('../../../utils/graph/applyEquation', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../../../utils/graph/applyEquation')>();
  const applyEquation: typeof actual.applyEquation = (
    state,
    equation,
    root,
    supplyPosition,
  ) => {
    if (projectionObservation.frozen) return applyFrozenEquation(state, equation, root);
    projectionObservation.read?.(equation.rule.key, root, state.computed);
    return actual.applyEquation(state, equation, root, supplyPosition);
  };
  return { ...actual, applyEquation };
});

vi.mock('../../../utils/graph/settleLayout/registers/replayHeldComponent', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../utils/graph/settleLayout/registers/replayHeldComponent')>();
  const replayHeldComponent: typeof actual.replayHeldComponent = (
    state, members, certificate, root, budget, carriesHeldSweep, unchangedReads, supplyPosition,
  ) => actual.replayHeldComponent(
    state, members, certificate, root, budget, carriesHeldSweep, unchangedReads,
    projectionObservation.frozen ? 0 : supplyPosition,
  );
  return { ...actual, replayHeldComponent };
});

vi.mock('../../../utils/graph/growArrayLayout', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../utils/graph/growArrayLayout')>();
  const growArrayLayout: typeof actual.growArrayLayout = (...args) =>
    projectionObservation.frozen ? generalGrowArrayLayout(...args) : actual.growArrayLayout(...args);
  return { ...actual, growArrayLayout };
});

vi.mock('../../../utils/graph/growRecursiveLayout', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../utils/graph/growRecursiveLayout')>();
  const growRecursiveLayout: typeof actual.growRecursiveLayout = (...args) =>
    projectionObservation.frozen ? generalGrowRecursiveLayout(...args) : actual.growRecursiveLayout(...args);
  return { ...actual, growRecursiveLayout };
});

vi.mock('../../../utils/graph/collectTrimmedArrays', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../utils/graph/collectTrimmedArrays')>();
  const collectTrimmedArrays: typeof actual.collectTrimmedArrays = (...args) =>
    projectionObservation.frozen ? generalCollectTrimmedArrays(...args) : actual.collectTrimmedArrays(...args);
  return { ...actual, collectTrimmedArrays };
});
