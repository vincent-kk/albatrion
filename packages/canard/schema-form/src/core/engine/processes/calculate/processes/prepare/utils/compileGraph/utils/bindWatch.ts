import type { ReadInput } from '../../../../../structures/contract/types/graphInput';
import type { BoundWatch } from '../../../../../structures/graph/types/selection';
import type { CompileUnit } from '../../../types/compileUnit';
import { resolveArgument } from './resolveArgument';

/**
 * Bind a single watch list independently of the formula that may observe it.
 * @param unit - The unit of the field; its `holders` gain the coordinates.
 * @param field - The field that watches.
 * @param paths - The paths supplied together by one declaration.
 * @param contextSlot - The occurrence of the whole form context.
 * @returns The bound list.
 */
export function bindWatch(
  unit: CompileUnit,
  field: number,
  paths: readonly ReadInput[],
  contextSlot: number,
): BoundWatch {
  const reads = paths.map((path) =>
    resolveArgument(unit, path, field, contextSlot),
  );
  unit.holders.push(reads);
  return { paths, reads };
}
