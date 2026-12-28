import {
  READ_INPUT_CLIMB_STEPS_KEY,
  READ_INPUT_FROM_ROOT_KEY,
} from '@/schema-form/core/engine/processes/calculate/structures/graph/constants/admission';

import { ESCAPED_CONTEXT_SEGMENT } from '@/schema-form/constants/pointerEscape';

import type { ReadInput } from '../../../../../structures/contract/types/graphInput';
import { ABSENT, ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { CompileUnit } from '../../../types/compileUnit';
import { REFUSAL_DEPENDENCY } from '../../../constants/compileRefusal';
import { READ_INPUT_CONTEXT_KEY } from '../../../constants/gateCondition';
import { addOccurrence } from './addOccurrence';
import { bindOuterRead } from './resolveRead/utils/bindOuterRead';
import { bindRecursiveRead } from './resolveRead/utils/bindRecursiveRead';
import { climbUnits } from './resolveRead/utils/climbUnits';
import { hasDeclaredPath } from './resolveRead/utils/hasDeclaredPath';
import { readLayoutStep } from './resolveRead/utils/readLayoutStep';
import { resolvePosition } from './resolveRead/utils/resolvePosition';

/**
 * Resolve one argument of an expression to the local index it reads in the host's unit: the context occurrence, or the
 * field reached from the root (`fromRoot`) or from the host by climbing `climbSteps` parents and descending `steps`
 * names. A climb above a template's root reaches its array in the enclosing unit. A field of an enclosing unit is read
 * as an external of each unit between (local index `count + e` stands for `externals[e]`); the host
 * unit's own count is not final while its rules bind, so its external is the placeholder `-(e + 2)`. From the first
 * position step on, the address is read through a position cell (`resolvePosition`). The operator `@`, which the
 * steps hold under its percent spelling, is the whole context right below the form's root and no field anywhere else.
 * @param unit - The host's unit; its graph's `externals` and those of the units between grow.
 * @param read - The argument.
 * @param host - The occurrence the rule evaluates at.
 * @param contextSlot - The occurrence of the whole form context in the form's unit.
 * @param readGate - Resolve the reached field's own decision instead of its output.
 * @returns The local index or placeholder (a position cell's for an address with a position step), or a refusal name:
 *   `dependency` when the address before its first position step holds no field.
 */
export function resolveRead(
  unit: CompileUnit,
  read: ReadInput,
  host: number,
  contextSlot: number,
  readGate = false,
): number | string {
  let at = host;
  let owner = unit;
  const isAbsolute = READ_INPUT_CONTEXT_KEY in read || READ_INPUT_FROM_ROOT_KEY in read;
  if (isAbsolute) {
    owner = unit.compilation.root;
    at = READ_INPUT_CONTEXT_KEY in read ? contextSlot : 0;
  }
  if (READ_INPUT_CONTEXT_KEY in read)
    return owner === unit ? at : bindOuterRead(unit, owner, at, true);
  if (READ_INPUT_CLIMB_STEPS_KEY in read) {
    [owner, at] = climbUnits(unit, read.climbSteps, host);
    // A repeated template can have a longer path to the root than its first occurrence.
    if (!readGate && owner !== unit && crossesRecursion(unit, owner))
      return bindRecursiveRead(unit, { host, read, absent: bindAbsence(unit) });
    if (at < 0) return readGate ? REFUSAL_DEPENDENCY : bindAbsence(unit);
  }
  const steps = read.steps;
  for (let stepIndex = 0; stepIndex < steps.length; stepIndex++) {
    const step = steps[stepIndex];
    if (at < 0) return REFUSAL_DEPENDENCY;
    if (step === ESCAPED_CONTEXT_SEGMENT && at === 0 && !owner.parent)
      return owner === unit
        ? contextSlot
        : bindOuterRead(unit, owner, contextSlot, true);
    const throughShell =
      !readGate &&
      owner.graph.propertyRegions?.has(at) &&
      hasDeclaredPath(owner.graph, at, steps.slice(stepIndex));
    // A step at an array is a position (`GraphInput` may spell it as a string, as buildGraphInput does).
    const [parent, child] = readLayoutStep(owner.graph, at, step);
    if (throughShell || (parent >= 0 && owner.graph.kind[parent] === ARRAY)) {
      const cell = resolvePosition(
        unit.compilation,
        owner.graph,
        throughShell ? at : parent,
        steps.slice(stepIndex),
      );
      return owner === unit
        ? cell
        : bindOuterRead(unit, owner, cell, isAbsolute);
    }
    at = child;
  }
  if (at >= 0 && readGate) at = owner.graph.ownGate[at];
  if (at < 0) return REFUSAL_DEPENDENCY;
  if (owner === unit) return at;
  return bindOuterRead(unit, owner, at, isAbsolute);
}

/** A repeated unit can belong to a different parent from the one that compiled it. */
function crossesRecursion(unit: CompileUnit, owner: CompileUnit): boolean {
  for (let current = unit; current !== owner; current = current.parent!)
    if (current.isRecursive || current.isPropertyRegion) return true;
  return false;
}

/** No root key or output can wake a reader with no such ancestor. */
function bindAbsence(unit: CompileUnit): number {
  return (unit.absentRead ??= addOccurrence(unit.graph, ABSENT, '', '', -1, 0));
}
