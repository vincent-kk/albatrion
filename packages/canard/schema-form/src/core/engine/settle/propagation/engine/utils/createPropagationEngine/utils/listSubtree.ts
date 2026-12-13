import type { Form } from '../../../../types/form';
import { readChildren } from './lifetimes/readChildren';

/**
 * List the live fields of a subtree breadth-first, children in layout order (an array's items in position order), the order of the
 * settled outcome's `interactionResets` (contract `SettledOutcome`).
 * @param form - The core state.
 * @param top - The subtree's root occurrence.
 * @returns The occurrences, `top` first.
 */
export function listSubtree(form: Form, top: number): number[] {
  const out = [top];
  for (let i = 0; i < out.length; i++) for (const child of readChildren(form, out[i])) if (form.live[child]) out.push(child);
  return out;
}
