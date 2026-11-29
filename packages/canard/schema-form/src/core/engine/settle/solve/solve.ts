import type { Solve } from '../types/solve';
import { calculateSolution } from './utils/graph/calculateSolution';

/**
 * Calculate one solution using the blueprint's deterministic dependency schedule.
 * @param input - Current raw source store, memory and operation context
 * @returns Complete readings and computation facts, or a budget diagnostic
 */
export const solve: Solve = (input) => calculateSolution(input, false);
