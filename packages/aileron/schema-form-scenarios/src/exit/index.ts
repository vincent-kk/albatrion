import type { FormScenario } from '../types';
export { branchExitScenario } from './branch-screen.scenario';
export { presenceReadersScenario } from './presence-readers.scenario';
import { retainInactiveScenario } from './retain-inactive.scenario';

/** Round trips of a field that leaves with its source value. */
export const exitScenarios: readonly FormScenario[] = [
  retainInactiveScenario,
];
