// Vitest interposes both arms at the same layout, component and read boundaries.
import { vi } from 'vitest';

import { calculateSolution as calculateFrozenSolution } from '../frozenSolve/utils/graph/calculateSolution';
import { applyEquation as applyFrozenEquation } from '../frozenSolve/utils/graph/applyEquation';
import { readEquationInputs as readFrozenInputs } from '../frozenSolve/utils/graph/readEquationInputs';
import { settleEquations } from '../../../utils/graph/settleEquations';
import { readFrozenEquation, readFrozenSolution } from '../readFrozenEquations';
import { generalGrowArrayLayout } from '../generalSchedule/generalGrowArrayLayout';
import { generalGrowRecursiveLayout } from '../generalSchedule/generalGrowRecursiveLayout';
import { generalCollectTrimmedArrays } from '../generalSchedule/generalCollectTrimmedArrays';
import { generalProjectField } from './generalProjectField';
import { generalSettleComponent } from './generalSettleComponent';
import { projectionObservation } from './projectionObservation';
import { FrozenLayoutShape } from './FrozenLayoutShape';

/** The frozen arm closes geometry independently of the checkpoint candidate. */
const frozenShapes = new WeakMap<object, FrozenLayoutShape>();

vi.mock('../../../utils/graph/settleEquations', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../utils/graph/settleEquations')>();
  const settleEquations: typeof actual.settleEquations = (input, reverse, journal) =>
    actual.settleEquations(input, reverse || projectionObservation.reverse, journal);
  return { ...actual, settleEquations };
});

vi.mock('../../../utils/graph/settleLayout/registers/seedChangedReaders', async (importOriginal) => {
  const actual = await importOriginal<
    typeof import('../../../utils/graph/settleLayout/registers/seedChangedReaders')
  >();
  const seedChangedReaders: typeof actual.seedChangedReaders = (...args) =>
    projectionObservation.observesEveryCursor ? undefined : actual.seedChangedReaders(...args);
  return { ...actual, seedChangedReaders };
});

vi.mock('../../../utils/graph/settleLayout/registers/replayHeldComponent', async (importOriginal) => {
  const actual = await importOriginal<
    typeof import('../../../utils/graph/settleLayout/registers/replayHeldComponent')
  >();
  // Early projection executes every canonical cursor in both arms so it compares what each cursor actually reads.
  const replayHeldComponent: typeof actual.replayHeldComponent = (...args) =>
    projectionObservation.observesEveryCursor ? undefined : actual.replayHeldComponent(...args);
  return { ...actual, replayHeldComponent };
});

vi.mock('../../../solve', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../solve')>();
  const solve: typeof actual.solve = (...args) => {
    projectionObservation.solves++;
    return projectionObservation.frozen
      ? calculateFrozenSolution(
          args[0],
          projectionObservation.reverse,
          (input, reverse) => readFrozenSolution(settleEquations(input, reverse)),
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
  const projectField: typeof actual.projectField = (state, ...args) => {
    if (!projectionObservation.frozen) return actual.projectField(state, ...args);
    const [template, path, parent, supplied, entry, prepared] = args;
    const { layoutRelation } = state;
    if (!state.isCollectingEquations || !layoutRelation)
      return generalProjectField(state, template, path, parent, supplied, entry, prepared);
    const shape = new FrozenLayoutShape(frozenShapes.get(layoutRelation)?.frames);
    frozenShapes.set(layoutRelation, shape);
    const projected = generalProjectField({ ...state, frozenShape: shape }, template, path, parent, supplied, entry, prepared);
    state.checkpoint?.record(projected, undefined);
    return projected;
  };
  return { ...actual, projectField };
});

vi.mock('../../../utils/graph/settleLayout/resolveLayoutGraph', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../utils/graph/settleLayout/resolveLayoutGraph')>();
  const resolveLayoutGraph: typeof actual.resolveLayoutGraph = (state, root, owner, candidateChanged, reverse) =>
    actual.resolveLayoutGraph(
      state, root, owner,
      projectionObservation.frozen ? !frozenShapes.get(owner)?.isUnchanged : candidateChanged,
      reverse,
    );
  return { ...actual, resolveLayoutGraph };
});

vi.mock('../../../utils/graph/settleComponent', async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import('../../../utils/graph/settleComponent')
    >();
  const settleComponent: typeof actual.settleComponent = (...args) =>
    projectionObservation.frozen
      ? { ...generalSettleComponent(args[0], args[1], args[2].map(readFrozenEquation), args[3]), withdrawn: new Map() }
      : actual.settleComponent(...args);
  return { ...actual, settleComponent };
});

vi.mock('../../../utils/graph/settleLayout', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../../../utils/graph/settleLayout')>();
  const settleLayout: typeof actual.settleLayout = (...args) => {
    const result = actual.settleLayout(...args);
    projectionObservation.read?.('complete layout', result.root);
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
    if (projectionObservation.frozen) return readFrozenInputs(state, readFrozenEquation(equation), root);
    projectionObservation.read?.('loop: ' + equation.rule.key, root);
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
  ) => {
    if (projectionObservation.frozen) return applyFrozenEquation(state, readFrozenEquation(equation), root);
    projectionObservation.read?.(equation.rule.key, root);
    return actual.applyEquation(state, equation, root);
  };
  return { ...actual, applyEquation };
});

vi.mock('../../../utils/graph/growArrayLayout', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../utils/graph/growArrayLayout')>();
  const growArrayLayout: typeof actual.growArrayLayout = (root, positions, counts, candidate) =>
    projectionObservation.frozen
      ? generalGrowArrayLayout(root, positions, counts)
      : actual.growArrayLayout(root, positions, counts, candidate);
  return { ...actual, growArrayLayout };
});

vi.mock('../../../utils/graph/growRecursiveLayout', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../utils/graph/growRecursiveLayout')>();
  const growRecursiveLayout: typeof actual.growRecursiveLayout = (input, root, discovered, ledger, candidate) =>
    projectionObservation.frozen
      ? generalGrowRecursiveLayout(input, root, discovered, ledger)
      : actual.growRecursiveLayout(input, root, discovered, ledger, candidate);
  return { ...actual, growRecursiveLayout };
});

vi.mock('../../../utils/graph/collectTrimmedArrays', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../utils/graph/collectTrimmedArrays')>();
  const collectTrimmedArrays: typeof actual.collectTrimmedArrays = (...args) =>
    projectionObservation.frozen ? generalCollectTrimmedArrays(...args) : actual.collectTrimmedArrays(...args);
  return { ...actual, collectTrimmedArrays };
});
