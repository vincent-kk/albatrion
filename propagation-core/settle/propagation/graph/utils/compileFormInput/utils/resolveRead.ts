import { ARRAY } from '../../../../constants/occurrenceKinds';
import type { CompileUnit } from '../../../../types/compileUnit';
import type { ReadInput } from '../../../../../types/engineContract/formInput';
import { resolvePosition } from './resolveRead/utils/resolvePosition';

/**
 * Resolve one argument of an expression to the local index it reads in the host's unit: the context occurrence, or the
 * field reached from the root (`fromRoot`) or from the host by climbing `climbSteps` parents and descending `steps`
 * names. A climb above a template's root reaches its array in the enclosing unit. A field of an enclosing unit is read
 * as an external of each unit between (MODEL "Templates": local index `count + e` stands for `externals[e]`); the host
 * unit's own count is not final while its rules bind, so its external is the placeholder `-(e + 2)`. From the first
 * position step on, the address is read through a position cell (`resolvePosition`, rule P1a).
 * @param unit - The host's unit; its graph's `externals` and those of the units between grow.
 * @param read - The argument.
 * @param host - The occurrence the rule evaluates at.
 * @param contextSlot - The occurrence of the whole form context in the form's unit.
 * @returns The local index or placeholder (a position cell's for an address with a position step), or a refusal name:
 *   `dependency` when the address before its first position step holds no field, or a name of class P1a's test.
 */
export function resolveRead(unit: CompileUnit, read: ReadInput, host: number, contextSlot: number): number | string {
  let at = host;
  let owner = unit;
  if ('context' in read || 'fromRoot' in read) {
    while (owner.parent) owner = owner.parent;
    at = 'context' in read ? contextSlot : 0;
  }
  if ('climbSteps' in read) for (let i = 0; i < read.climbSteps && at >= 0; i++) [owner, at] = owner.g.parent[at] < 0 && owner.parent ? [owner.parent, owner.array] : [owner, owner.g.parent[at]];
  const steps = 'context' in read ? [] : read.steps;
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    if (at < 0) return 'dependency';
    // A step at an array is a position (`FormInput` may spell it as a string, as describeBlueprint does).
    if (owner.g.kind[at] === ARRAY) return resolvePosition(unit, owner, at, steps, i);
    at = owner.g.childByKey[at]?.get(String(step))?.[0] ?? -1;
  }
  return at < 0 ? 'dependency' : owner === unit ? at : reachExternal(unit, owner, at, false);
}

/** The index of `owner`'s occurrence `at` in `unit`: a placeholder in the host unit, `count + e` in a final one. */
function reachExternal(unit: CompileUnit, owner: CompileUnit, at: number, isFinal: boolean): number {
  const local = unit.parent === owner ? at : reachExternal(unit.parent!, owner, at, true);
  let e = unit.g.externals.indexOf(local);
  if (e < 0) e = unit.g.externals.push(local) - 1;
  return isFinal ? unit.g.count + e : -(e + 2);
}
