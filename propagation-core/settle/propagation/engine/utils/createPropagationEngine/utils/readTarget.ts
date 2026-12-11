import type { Target } from '../../../../../types/engineContract/formEngine';
import type { EngineState } from '../../../../types/engineState';

/**
 * Resolve an operation's target to a live field occurrence: a held lifetime by its reference, an address by walking
 * the layout's names from the root.
 * @param state - The engine state.
 * @param target - A lifetime or an address.
 * @returns The occurrence, or -1 when the lifetime is not live or the address holds no live field.
 */
export function readTarget(state: EngineState, target: Target): number {
  const form = state.form;
  if (!form) return -1;
  let at = 0;
  if (typeof target === 'number') at = target;
  else for (const step of target.segments) at = at < 0 ? -1 : form.graph.childByKey[at]?.get(String(step))?.[0] ?? -1;
  return at >= 0 && at < state.compiled.fields.length && form.live[at] ? at : -1;
}
