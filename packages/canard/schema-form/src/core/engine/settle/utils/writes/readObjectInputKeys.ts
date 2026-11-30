import { hasOwnProperty } from '@winglet/common-utils/lib';

import type { BlueprintNode } from '../../../blueprint';

/**
 * Recognize the own keys a whole object input can supply.
 * @param value - Object input whose keys are inspected without reading any value
 * @param templates - Branch candidates at this address, in declaration order
 * @returns Declared own keys in first declaration order with every child candidate, followed by
 * enumerable extras in own-key order with no candidate
 */
export function readObjectInputKeys(
  value: object,
  templates: readonly BlueprintNode[],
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
  for (const key of Object.keys(value)) {
    if (!keys.has(key)) keys.set(key, undefined);
  }
  return keys;
}
