import type {
  InjectionState,
  InjectionWrite,
} from '../../../../../../structures/state/types/injectionState';
import { formatPath } from '../../../../../../structures/state/utils/address/formatPath';

/**
 * List the writes of a wave that changed something, in their order. One that a later write at or above its address
 * replaced is left out.
 * @param writes - The writes of the wave.
 * @param touched - The writes that changed something, with the number of names that lead to what changed.
 * @returns The address of each change and the field whose handler asked for it.
 */
export function listTouches(
  writes: readonly InjectionWrite[],
  touched: ReadonlyMap<InjectionWrite, number>,
): InjectionState['applied'] {
  const applied: InjectionState['applied'] = [];
  const later = new Set<string>();
  for (let at = writes.length - 1; at >= 0; at--) {
    const write = writes[at];
    if (!touched.has(write)) continue;
    const names = [...write.path, ...write.below];
    const isReplaced = names.some((_, index) =>
      later.has(formatPath(names.slice(0, index + 1))),
    );
    later.add(formatPath(names));
    if (!isReplaced)
      applied.push({
        path: names.slice(0, touched.get(write)),
        owner: write.owner,
      });
  }
  return applied.reverse();
}
