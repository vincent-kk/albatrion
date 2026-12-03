// Vitest interposes both arms at the same layout, component and read boundaries.
import { vi } from 'vitest';

import { generalProjectField } from './generalProjectField';
import { generalSettleComponent } from './generalSettleComponent';
import { projectionObservation } from './projectionObservation';

vi.mock('../../../solve', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../solve')>();
  const solve: typeof actual.solve = (...args) => {
    projectionObservation.solves++;
    return actual.solve(...args);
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
      ? generalSettleComponent(...args)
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
    projectionObservation.read?.(equation.rule.key, root);
    return actual.applyEquation(state, equation, root);
  };
  return { ...actual, applyEquation };
});
