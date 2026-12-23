import type { FormReading } from '../../types/formReading';
import type { SelectedFacts } from '../../../graph/types/selection';

/**
 * Read the canonical solved facts at an address, through any of its twins.
 * @param state - The mounted state and its current Solve.
 * @param id - A local field's mounted occurrence id.
 * @returns The current selection facts, or undefined before the selector ran or at a fixed field.
 */
export function readSelection(state: FormReading, id: number): SelectedFacts | undefined {
  const plan = state.selectionAt[id];
  if (!plan) return undefined;
  const value = state.solved[state.instanceMap[id][plan.occurrence]];
  return isSelectedFacts(value) ? value : plan.initial;
}

/** A selector has either undecided state or a solved fact record. */
function isSelectedFacts(value: unknown): value is SelectedFacts {
  return value !== null && typeof value === 'object' && 'selections' in value;
}
