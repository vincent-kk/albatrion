import {
  GUARD_CONDITION_KEY,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/conditions';

import type { GateInput } from '../../../../structures/contract/types/graphInput';
import type { State } from '../../../../structures/state/types/state';

/**
 * Call a bound validator with its observed host or the named values present at that host.
 * @param guard - The mounted validator service, if supplied.
 * @param gate - The authored validator condition.
 * @param reads - The host readings in authored order.
 * @returns Its decision, or undefined when no validator applies. Validator failures propagate to the caller.
 */
export function invokeGuard(guard: State['guard'], gate: GateInput, reads: readonly unknown[]): boolean | undefined {
  if (!(GUARD_CONDITION_KEY in gate.condition)) return undefined;
  const { names } = gate.condition;
  const value = names === undefined ? reads[0] : Object.fromEntries(names.flatMap((name, index) =>
    reads[index] === undefined ? [] : [[name, reads[index]]]));
  return guard?.(gate, value);
}
