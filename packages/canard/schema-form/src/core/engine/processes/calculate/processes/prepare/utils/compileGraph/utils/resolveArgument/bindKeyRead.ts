import {
  READ_INPUT_CLIMB_STEPS_KEY,
  READ_INPUT_FROM_ROOT_KEY,
} from '@/schema-form/core/engine/processes/calculate/structures/graph/constants/admission';

import type { ReadInput } from '../../../../../../structures/contract/types/graphInput';
import type { CompileUnit } from '../../../../types/compileUnit';
import { bindOuterRead } from '../resolveRead/utils/bindOuterRead';
import { climbUnits } from '../resolveRead/utils/climbUnits';
import { descendLayouts } from '../resolveRead/utils/descendLayouts';
import { findKey } from './bindKeyRead/findKey';

/**
 * Bind an address whose last names no declaration offers to a `KEY` occurrence beside the deepest declared field on the
 * way. Reads of one address share it.
 * @param unit - The reader's unit.
 * @param read - The address, which `resolveRead` could not follow to a field.
 * @param host - The occurrence the reader evaluates at.
 * @returns The local index of the `KEY` occurrence, or the placeholder of an external.
 */
export function bindKeyRead(
  unit: CompileUnit,
  read: ReadInput,
  host: number,
): number {
  let owner = unit;
  let holder = 0;
  if (READ_INPUT_FROM_ROOT_KEY in read)
    while (owner.parent) owner = owner.parent;
  else if (READ_INPUT_CLIMB_STEPS_KEY in read)
    [owner, holder] = climbUnits(unit, read.climbSteps, host);
  const steps = 'steps' in read ? read.steps : [];
  const end = descendLayouts(owner.graph, !owner.parent, holder, steps);
  if (end.kind !== 'key') throw new Error('A declaration offers the address');
  const at = findKey(owner, end.at, end.rest);
  return owner === unit
    ? at
    : bindOuterRead(unit, owner, at, READ_INPUT_FROM_ROOT_KEY in read);
}
