import type { SelectedFacts } from '../../../graph/types/selection';
import type { FormReading } from '../../types/formReading';
import type { ReadDecision } from '../../types/readDecision';
import { isSelectedFacts } from './isSelectedFacts';

/**
 * Read the canonical solved facts at an address, through any of its twins.
 * @param state - The mounted state and its current Solve.
 * @param id - A local field's mounted occurrence id.
 * @param read - Reads the selection when it is not the one in effect.
 * @returns The current selection facts, or undefined before the selector ran or at a fixed field.
 */
export function readSelection(
  state: FormReading,
  id: number,
  read?: ReadDecision,
): SelectedFacts | undefined {
  const plan = state.selectionAt[id];
  if (!plan) return undefined;
  const selection = state.instanceMap[id][plan.occurrence];
  const value = read ? read(selection) : state.solved[selection];
  return isSelectedFacts(value) ? value : plan.initial;
}
