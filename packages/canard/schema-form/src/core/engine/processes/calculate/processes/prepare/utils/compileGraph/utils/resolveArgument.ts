import type { ReadInput } from '../../../../../structures/contract/types/graphInput';
import type { CompileUnit } from '../../../types/compileUnit';
import { REFUSAL_DEPENDENCY } from '../../../constants/compileRefusal';
import { bindKeyRead } from './resolveArgument/bindKeyRead';
import { resolveRead } from './resolveRead';

/**
 * Resolve one argument of a condition or a formula. An address no declaration offers is no error: a condition reads the
 * key an object holds there, and a formula reads undefined.
 * @param unit - The host's unit.
 * @param read - The argument.
 * @param host - The occurrence the rule evaluates at.
 * @param contextSlot - The occurrence of the whole form context.
 * @returns The local index or placeholder, or a refusal name (`resolveRead`).
 */
export function resolveArgument(
  unit: CompileUnit,
  read: ReadInput,
  host: number,
  contextSlot: number,
): number | string {
  const at = resolveRead(unit, read, host, contextSlot);
  // The region of a recursive property is compiled apart, so a name can be declared where this unit does not see it.
  return at === REFUSAL_DEPENDENCY && !unit.ungatedReferences
    ? bindKeyRead(unit, read, host)
    : at;
}
