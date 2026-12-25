import {
  READ_INPUT_CLIMB_STEPS_KEY,
  READ_INPUT_FROM_ROOT_KEY,
} from '@/schema-form/core/engine/processes/calculate/structures/graph/constants/admission';

import type { ReadInput } from '../../../../../../structures/contract/types/graphInput';
import type { CompileUnit } from '../../../../types/compileUnit';
import { bindOuterRead } from '../resolveRead/utils/bindOuterRead';
import { climbUnits } from '../resolveRead/utils/climbUnits';
import { readLayoutStep } from '../resolveRead/utils/readLayoutStep';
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
  let depth = 0;
  const steps = 'steps' in read ? read.steps : [];
  for (; depth < steps.length; depth++) {
    const [, child] = readLayoutStep(owner.graph, holder, steps[depth]);
    if (child < 0) break;
    holder = child;
  }
  const { graph } = owner;
  const at = findKey(owner, graph.slot[holder], steps.slice(depth));
  return owner === unit
    ? at
    : bindOuterRead(unit, owner, at, READ_INPUT_FROM_ROOT_KEY in read);
}
