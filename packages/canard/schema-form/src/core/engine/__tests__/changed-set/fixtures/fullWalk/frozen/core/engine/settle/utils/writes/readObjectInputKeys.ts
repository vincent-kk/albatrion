// Frozen for judge W from src/core/engine/settle/utils/writes/readObjectInputKeys.ts at 544b08ba1.
import { hasOwnProperty } from '@winglet/common-utils/lib';

import type { BlueprintNode } from '@/schema-form/core/engine/blueprint';

/**
 * Recognize the own keys a whole object input can supply.
 * @param value - Object input whose keys are inspected without reading any value
 * @param templates - Branch candidates at this address, in declaration order
 * @param preserveInputOrder - Whether an opaque payload reads keys in input order
 * @returns Recognized own keys with every child candidate, and enumerable extras with no candidate
 */
export function readObjectInputKeys(
  value: object,
  templates: readonly BlueprintNode[],
  preserveInputOrder = false,
): ReadonlyMap<string, readonly BlueprintNode[] | undefined> {
  const keys: Map<string, BlueprintNode[] | undefined> = new Map();
  for (const template of templates) {
    for (const { name, node } of template.childEntries) {
      const candidates = keys.get(name);
      if (candidates) {
        if (!candidates.includes(node)) candidates.push(node);
      } else if (hasOwnProperty(value, name)) keys.set(name, [node]);
    }
  }
  if (preserveInputOrder) {
    const ordered: typeof keys = new Map();
    for (const key of Object.getOwnPropertyNames(value))
      if (
        keys.has(key) ||
        Object.prototype.propertyIsEnumerable.call(value, key)
      )
        ordered.set(key, keys.get(key));
    for (const [key, candidates] of keys)
      if (!ordered.has(key)) ordered.set(key, candidates);
    return ordered;
  }
  for (const key of Object.keys(value)) {
    if (!keys.has(key)) keys.set(key, undefined);
  }
  return keys;
}
