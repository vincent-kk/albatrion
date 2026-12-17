import type { EngineState } from '../../../../structures/state/types/engineState';
import type { Form } from '../../../../structures/state/types/form';
import { admitLifetime } from './admitLifetime';
import { readChildren } from './readChildren';
import { readRef } from './readRef';

/**
 * Admit every live field of a subtree that holds no lifetime yet, in the preorder of the installed layout, parent
 * first (MODEL 289: so a child's ref is greater than its parent's). A field that holds a lifetime keeps it.
 * @param state - The engine state; gains the new lifetimes.
 * @param form - The core state.
 * @param top - The subtree's root occurrence.
 * @param admitted - Gains the newly admitted occurrences, in that preorder.
 * @returns `admitted`.
 */
export function admitSubtree(state: EngineState, form: Form, top: number, admitted: number[]): number[] {
  if (!form.live[top]) return admitted;
  if (readRef(state, form, top) < 0) {
    admitLifetime(state, form, top);
    admitted.push(top);
  }
  for (const child of readChildren(form, top)) admitSubtree(state, form, child, admitted);
  return admitted;
}
