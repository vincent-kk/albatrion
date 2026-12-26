import type { ContributionInput } from '../../../../../structures/contract/types/graphInput';
import type { CompileUnit } from '../../../types/compileUnit';
import { resolveArgument } from './resolveArgument';

/**
 * Resolve the paths every declaration of an address watches. The formula of the address observes them besides its own
 * arguments, so it runs again when one changes.
 * @param unit - The unit of the field; its `holders` gain the list.
 * @param field - The field that watches.
 * @param inputs - The declarations of the address, applied or not.
 * @param contextSlot - The occurrence of the whole form context.
 * @returns The watched coordinates, or the first refusal.
 */
export function bindWatchReads(
  unit: CompileUnit,
  field: number,
  inputs: readonly ContributionInput[],
  contextSlot: number,
): number[] | string {
  const reads: number[] = [];
  for (const read of inputs.flatMap(({ watch }) => watch ?? [])) {
    const at = resolveArgument(unit, read, field, contextSlot);
    if (typeof at === 'string') return at;
    reads.push(at);
  }
  unit.holders.push(reads);
  return reads;
}
