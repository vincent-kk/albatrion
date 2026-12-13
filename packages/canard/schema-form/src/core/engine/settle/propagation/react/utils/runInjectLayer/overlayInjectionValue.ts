import type { ReactionPath } from '../../../types/reactionLineage';
import { isRecord } from '../../../utils/values/isRecord';
import { readOwnKey } from '../../../utils/values/readOwnKey';
import { setOwnKey } from '../../../utils/values/setOwnKey';

/**
 * Overlay an effective write on the layer's output without changing the observed solution (MODEL 274).
 * @param root - The working value at this level.
 * @param path - The validated address.
 * @param next - The value written.
 * @param owned - Containers this layer already copied.
 * @param depth - The next path step.
 * @returns The updated working root.
 */
export function overlayInjectionValue(root: unknown, path: ReactionPath, next: unknown, owned: WeakSet<object>, depth = 0): unknown {
  if (depth === path.length) return next;
  const step = path[depth];
  if (typeof step === 'number') {
    const array = Array.isArray(root) ? owned.has(root) ? root : root.slice() : [];
    owned.add(array);
    while (array.length < step) array.push(null);
    array[step] = overlayInjectionValue(array[step], path, next, owned, depth + 1);
    return array;
  }
  const record = isRecord(root) ? owned.has(root) ? root : { ...root } : {};
  owned.add(record);
  setOwnKey(record, step, overlayInjectionValue(readOwnKey(record, step), path, next, owned, depth + 1));
  return record;
}
