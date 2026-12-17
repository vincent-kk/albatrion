import type { Form } from '../../types/form';
import { settleSelectedFacts } from './settleSelectedFacts';
import type { SelectedFacts } from '../../../graph/types/selection';

/**
 * Read the canonical solved facts at an address, through any of its twins.
 * @param form - The mounted form and its current Solve.
 * @param id - A local field's mounted occurrence id.
 * @param readGate - The decision reader for an empty member at departure.
 * @returns The current selection facts, or undefined before the selector ran or at a fixed field.
 */
export function readSelection(form: Form, id: number, readGate?: (id: number) => unknown): SelectedFacts | undefined {
  const plan = form.selectionAt[id];
  if (!plan) return undefined;
  const selector = form.instanceMap[id][plan.occurrence];
  if (readGate && plan.occurrence >= 0) return settleSelectedFacts(form, selector, plan, readGate);
  const value = form.solved[selector];
  return isSelectedFacts(value) ? value : plan.initial;
}

/** A selector has either undecided state or a solved fact record. */
function isSelectedFacts(value: unknown): value is SelectedFacts {
  return value !== null && typeof value === 'object' && 'selections' in value;
}
