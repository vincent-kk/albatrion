import type { State } from '../../types/state';
import { resolveSelection } from './resolveSelection';
import type { SelectedFacts } from '../../../graph/types/selection';

/**
 * Read the canonical solved facts at an address, through any of its twins.
 * @param state - The mounted state and its current Solve.
 * @param id - A local field's mounted occurrence id.
 * @param readGate - The decision reader for an empty member at departure.
 * @returns The current selection facts, or undefined before the selector ran or at a fixed field.
 */
export function readSelection(state: State, id: number, readGate?: (id: number) => unknown): SelectedFacts | undefined {
  const plan = state.selectionAt[id];
  if (!plan) return undefined;
  const selector = state.instanceMap[id][plan.occurrence];
  if (readGate && plan.occurrence >= 0) return resolveSelection(state, selector, plan, readGate);
  const value = state.solved[selector];
  return isSelectedFacts(value) ? value : plan.initial;
}

/** A selector has either undecided state or a solved fact record. */
function isSelectedFacts(value: unknown): value is SelectedFacts {
  return value !== null && typeof value === 'object' && 'selections' in value;
}
