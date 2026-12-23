import { isPlainObject } from '@winglet/common-utils/filter';
import { getOwnProperty } from '@winglet/common-utils/object';

import { GUARD_CONDITION_KEY } from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/conditions';

import { OBJECT } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { BoundGate } from '../../../../../../structures/graph/types/selection';
import type { FormReading } from '../../../../../../structures/state/types/formReading';
import { findLiveTwin } from '../../../../../../structures/state/utils/selections/findLiveTwin';
import { readShownFact } from '../../../../utils/equations/selection/readShownFact';
import { readStoredGuardHost } from './readGuardFact/readStoredGuardHost';

/**
 * Read one validator input from the host or its named child.
 * @param state - The current solve.
 * @param instance - Coordinates of the mounted host's template.
 * @param read - The local input coordinate, or -1 for an undeclared name.
 * @param index - Position of the input in the authored names.
 * @param gate - The guard giving the read its source or output semantics.
 * @returns The value at the read address.
 */
export function readGuardFact(
  state: FormReading,
  instance: readonly number[],
  read: number,
  index: number,
  gate: BoundGate,
): unknown {
  if (gate.storedHost)
    return readStoredGuardHost(state, instance[gate.host], gate.storedHost);
  if (read >= 0)
    return readShownFact(state, instance[read], gate.rawTarget === read);
  const { condition } = gate.input;
  if (!(GUARD_CONDITION_KEY in condition) || !condition.names) return undefined;
  const host = findLiveTwin(state, instance[gate.host]);
  if (state.kind[host] !== OBJECT) return undefined;
  const source = state.stored[state.slot[host]];
  return isPlainObject(source)
    ? getOwnProperty(source, condition.names[index])
    : undefined;
}
