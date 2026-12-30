import { isPlainObject } from '@winglet/common-utils/filter';

import { ownedSchemaValues } from '../../../../../foundations/utils/cache/valueMemos';
import type { PropertyDeclaration } from '../../../../../structures/blueprint';
import type { MergedResults } from '../../types/options';
import { findPresentation } from './sharePresentation';

/**
 * Fold presentation keys in setting order. The authored reader already removed undefined keys.
 * @param ordered - Applied declarations, from the lowest to the highest precedence.
 * @param groups - The latest groups of the same field and merge policy.
 * @returns A sole supplier, an unchanged group, or a new group holding the winning values.
 */
export function mergePresentation(
  ordered: readonly PropertyDeclaration[],
  groups?: MergedResults['presentations'],
): unknown {
  let first: unknown;
  let keys: Map<string, unknown> | undefined;
  for (const { schema } of ordered) {
    if (typeof schema !== 'object' || schema.presentation === undefined) continue;
    const group = schema.presentation;
    if (
      !isPlainObject(first) ||
      !isPlainObject(group) ||
      (!keys && Object.keys(first).length === 0)
    ) {
      first = group;
      keys = undefined;
      continue;
    }
    const entries = Object.entries(group);
    if (!entries.length) continue;
    keys ??= new Map(Object.entries(first));
    for (const [name, value] of entries) keys.set(name, value);
  }
  if (!keys) return first;
  const held = groups && findPresentation(groups, keys);
  if (held) return held;
  const merged = Object.fromEntries(keys);
  ownedSchemaValues.add(merged);
  return merged;
}
