import { CYCLIC } from '../../../../../../structures/state/constants/cyclic';
import type { Graph } from '../../../../../../structures/graph/types/graph';
import { copyOnEntry } from '../../../../../../structures/state/utils/values/copyOnEntry';

/**
 * Copy input positions through the array layout's declared item addresses (MODEL 63, 86, 278).
 * @param graph - The template containing the array address.
 * @param local - One field at the address.
 * @param value - The caller's array.
 * @param path - The container ancestors of the input.
 * @param merge - Whether the caller is supplying a patch.
 * @param copy - The declared portion copier.
 * @returns The copied array or the cycle marker.
 */
export function copyDeclaredArray(graph: Graph, local: number, value: readonly unknown[], path: object[],
  merge: boolean,
  copy: (graph: Graph, local: number, value: unknown, path: object[], merge: boolean) => unknown): unknown {
  const at = graph.copyArrayAt![local];
  const tail = graph.template[at];
  if (!tail) return copyOnEntry(value, path, true);
  if (path.includes(value)) return CYCLIC;
  path.push(value);
  const prefix = graph.prefix[at];
  const items = new Array<unknown>(value.length);
  for (let index = 0; index < items.length; index++) {
    const item = Object.prototype.hasOwnProperty.call(value, index)
      ? copy(prefix?.[index] ?? tail, 0, value[index], path, merge)
      : undefined;
    if (item === CYCLIC) return CYCLIC;
    items[index] = item;
  }
  path.pop();
  return items;
}
