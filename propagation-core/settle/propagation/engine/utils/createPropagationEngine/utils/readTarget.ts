import type { Target } from '../../../../../types/engineContract/formEngine';
import { ARRAY } from '../../../../constants/occurrenceKinds';
import type { EngineState } from '../../../../types/engineState';
import { readRef } from './lifetimes/readRef';

/** The root occurrence. `admitLifetime` gives a field of the form's own graph its occurrence id as its ref, so the
 * engine's `rootRef` is this id too. */
const ROOT = 0;

/**
 * Resolve an operation's target to the live field occurrence that holds it (the contract's `Target`): the root's ref
 * names the root whether or not the root's lifetime was admitted yet (formEngine.ts `rootRef`), so it resolves as the
 * address `[]`; another held lifetime by its ref, wherever its item moved; an address by walking the layout from the
 * root, a name through the field's template and a position through its array's items.
 * @param state - The engine state.
 * @param target - A lifetime or an address.
 * @returns The occurrence, or -1 when the lifetime ended or is not live, or the address holds no live field.
 */
export function readTarget(state: EngineState, target: Target): number {
  const form = state.form;
  if (!form) return -1;
  let at = ROOT;
  if (typeof target === 'number') {
    if (target !== ROOT) at = readRef(state, form, state.idOf[target] ?? -1) === target ? state.idOf[target] : -1;
  } else for (const step of target.segments) {
    if (at < 0) break;
    if (form.kind[at] === ARRAY) at = typeof step === 'number' ? form.items[at]?.[step] ?? -1 : -1;
    else at = form.inst[at][form.tmpl[at].childByKey[form.local[at]]?.get(String(step))?.[0] ?? -1] ?? -1;
  }
  // Before the first operation no lifetime exists yet, so an address names the occurrence it reaches.
  return at >= 0 && form.live[at] && (readRef(state, form, at) >= 0 || form.operation === 0) ? at : -1;
}
