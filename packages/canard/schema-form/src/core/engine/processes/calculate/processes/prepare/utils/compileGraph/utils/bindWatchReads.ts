import type { ReadInput } from '../../../../../structures/contract/types/graphInput';
import type { CompileUnit } from '../../../types/compileUnit';
import { resolveArgument } from './resolveArgument';

/**
 * Resolve a single watch list independently of the formula that may observe it.
 * @param unit - The unit of the field; its `holders` gain the list.
 * @param field - The field that watches.
 * @param watch - The paths supplied together by one declaration.
 * @param contextSlot - The occurrence of the whole form context.
 * @returns The watched coordinates, or the first refusal.
 */
export function bindWatchReads(
  unit: CompileUnit,
  field: number,
  watch: readonly ReadInput[],
  contextSlot: number,
): number[] | string {
  const reads: number[] = [];
  for (const read of watch) {
    const at = resolveArgument(unit, read, field, contextSlot);
    if (typeof at === 'string') return at;
    reads.push(at);
  }
  unit.holders.push(reads);
  return reads;
}
