import { isPlainObject } from '@winglet/common-utils/filter';
import { setDataProperty } from '@winglet/common-utils/object';

import { CYCLIC } from '../../../../../../structures/state/constants/cyclic';
import type { Graph } from '../../../../../../structures/graph/types/graph';
import { copyOnEntry } from '../../../../../../structures/state/utils/values/copyOnEntry';
import { readDeclaredKeySnapshot } from './readDeclaredKeySnapshot';
import { copyDeclaredArray } from './copyDeclaredArray';

/**
 * Copy a declared portion using its supplied container route (MODEL 63, 65, 278).
 * @param graph - The template at the supplied address, including every candidate layout.
 * @param local - One field at that address.
 * @param value - The caller's value, read once per recognized key.
 * @param path - The input containers currently being copied.
 * @param merge - Whether the caller is supplying a patch.
 * @returns The copied portion or the cycle marker.
 */
export function copyDeclaredInput(graph: Graph, local: number, value: unknown, path: object[], merge: boolean): unknown {
  if (Array.isArray(value)) return copyDeclaredArray(graph, local, value, path, merge, copyDeclaredInput);
  const layout = graph.copyObject![local];
  if (!layout) return copyOnEntry(value, path, true);
  if (!isPlainObject(value)) return value;
  if (path.includes(value)) return CYCLIC;
  path.push(value);
  const copy: Record<string, unknown> = {};
  const { named, order } = layout;
  const keys = readDeclaredKeySnapshot(value, named, order);
  for (let keyIndex = 0; keyIndex < keys.length; keyIndex++) {
    const key = keys[keyIndex];
    const read = value[key];
    const item = read !== null && typeof read === 'object'
      ? copyChild(graph, named.get(key)?.[0], read, path, merge)
      : read;
    if (item === CYCLIC) return CYCLIC;
    setDataProperty(copy, key, item);
  }
  path.pop();
  return copy;
}

/** Follow the declared child route or copy an undeclared container as data. */
function copyChild(graph: Graph, child: number | undefined, value: object, path: object[], merge: boolean): unknown {
  return child === undefined
    ? copyOnEntry(value, path, merge)
    : copyDeclaredInput(graph, child, value, path, merge);
}
