import { isArray, isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import { getItemEntries } from '../../../blueprint';
import type { BlueprintNode } from '../../../blueprint';
import type { FieldPath } from '../../types/address';
import type { ModelValue } from '../../types/modelData';
import type { LoadProtection } from '../../types/sourceState';
import { readProtectedValue } from './readProtectedValue';

/**
 * Fill only the portions of a proposal permitted by protected data and defaults.
 * @param load - Raw input and initial-default anchors for this load
 * @param path - Address to fill
 * @param proposed - Authored default or derived proposal
 * @param template - Layout describing declared places within the proposal
 * @returns Filled source with protected data and membership intact
 */
export const fillProtectedValue = (
  load: LoadProtection,
  path: FieldPath,
  proposed: ModelValue,
  template: BlueprintNode | undefined,
): ModelValue => {
  const held = readProtectedValue(load, path);
  if (template?.strategy === 'terminal')
    return held === undefined ? proposed : held;
  if (isArray(proposed) && (held === undefined || isArray(held))) {
    const count =
      held === undefined
        ? proposed.length
        : Math.min(
            Math.max(held.length, proposed.length),
            Math.max(held.length, template?.prefixItems?.length ?? 0),
          );
    return Array.from({ length: count }, (_, index) =>
      fillProtectedValue(
        load,
        [...path, index],
        proposed[index],
        template && getItemEntries(template, index)[0]?.node,
      ),
    );
  }
  if (
    isPlainObject<Readonly<Record<string, ModelValue>>>(proposed) &&
    (held === undefined ||
      isPlainObject<Readonly<Record<string, ModelValue>>>(held))
  ) {
    const declared = new Map<string, BlueprintNode>();
    for (const { name, node } of template?.childEntries ?? [])
      if (node.kind !== 'virtual' && !declared.has(name))
        declared.set(name, node);
    const names = new Set([
      ...Object.keys(held ?? {}),
      ...Object.keys(proposed),
    ]);
    for (const name of declared.keys())
      if (hasOwnProperty(proposed, name)) names.add(name);
    return Object.fromEntries(
      [...names].flatMap((name) => {
        if (
          held !== undefined &&
          !hasOwnProperty(held, name) &&
          !declared.has(name)
        )
          return [];
        const value = fillProtectedValue(
          load,
          [...path, name],
          hasOwnProperty(proposed, name) ? proposed[name] : undefined,
          declared.get(name),
        );
        return [[name, value]];
      }),
    );
  }
  return held === undefined ? proposed : held;
};
