import type { Form } from '../../../../types/form';

/**
 * List the live fields of a subtree breadth-first, children in layout order (plan-3 section 4, `interactionResets`).
 * @param form - The core state.
 * @param top - The subtree's root occurrence.
 * @returns The occurrences, `top` first.
 */
export function listSubtree(form: Form, top: number): number[] {
  const out = [top];
  for (let i = 0; i < out.length; i++) for (const child of form.graph.children[out[i]]) if (form.live[child]) out.push(child);
  return out;
}
