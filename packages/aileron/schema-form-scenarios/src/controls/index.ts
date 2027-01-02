import type { FormScenario } from '../types';
export { virtualizationScenario } from './virtualization.scenario';
import { controlsRenderScenarios } from './render.scenario';
import { stateScenarios } from './states.scenario';
import { scopeScenarios } from './scope.scenario';
import { visiblePreservesValueScenario } from './visible-value.scenario';

/** Local state combinations, declaration scope, and hidden values. */
export const controlsScenarios: readonly FormScenario[] = [
  ...stateScenarios, ...scopeScenarios, visiblePreservesValueScenario,
  ...controlsRenderScenarios,
];
