// Frozen for judge W from src/core/engine/settle/utils/loadProtection/mergeLoadValues.ts at 544b08ba1.
import { isArray } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import type { BlueprintNode } from '@/schema-form/core/engine/blueprint';
import type { FieldPath } from '@/schema-form/core/engine/settle/types/address';
import type { ModelValue } from '@/schema-form/core/engine/settle/types/modelData';
import type { ReadProtectionTypes } from '@/schema-form/core/engine/settle/types/sourceState';
import { isPlainValueObject } from '../readings/isPlainValueObject';
import { groupNamedStorageEntries } from '../sources/groupNamedStorageEntries';
import { readSlotStrategy } from '../sources/readSlotStrategy';
import { readStorageEntries } from '../sources/readStorageEntries';

/** Call-specific restrictions on the held value and its declared places. */
interface LoadMergePolicy {
  /** Whether the old value may hold this address. */
  readonly accepts?: (path: FieldPath, value: ModelValue) => boolean;
  /** Accepted owner of data-declared places, including only initial entries. */
  readonly extent?: (path: FieldPath) => ModelValue;
  /** Strategy of any aligned slot encountered in the load reading. */
  readonly readStrategy: ReadProtectionTypes['readStrategy'];
  /** Keep only the entries the proposal itself supplies. */
  readonly onlySupplied?: boolean;
}

/**
 * Combine raw values at a load address, admitting schema-declared empty places.
 * @param held - Earlier source or supplied default with priority
 * @param proposed - Source for remaining places
 * @param path - Absolute address of these values
 * @param template - Field layout, absent at an opaque key
 * @param policy - Acceptance and initialized extent for this combination
 * @returns Combined raw value, or the supplied entries when requested
 */
export function mergeLoadValues(
  held: ModelValue,
  proposed: ModelValue,
  path: FieldPath,
  template: BlueprintNode | undefined,
  policy: LoadMergePolicy,
): ModelValue {
  const { accepts, extent, onlySupplied } = policy;
  if (
    held === undefined ||
    ((onlySupplied || proposed !== undefined) &&
      accepts?.(path, held) === false)
  )
    return proposed;
  if (
    readSlotStrategy(
      undefined,
      policy.readStrategy(path),
      template && [template],
    ) === 'terminal'
  )
    return onlySupplied ? undefined : held;
  const owner = extent?.(path);
  if (isArray(held) && isArray(proposed)) {
    const limit = isArray(owner)
      ? Math.max(owner.length, template?.prefixItems?.length ?? 0)
      : Infinity;
    const length = Math.min(
      onlySupplied ? proposed.length : Math.max(held.length, proposed.length),
      limit,
    );
    const entries = Array.from({ length }, (_, index) =>
      mergeLoadValues(
        held[index],
        proposed[index],
        [...path, index],
        template && readStorageEntries([template], index)[0]?.node,
        policy,
      ),
    );
    return !onlySupplied || entries.some((entry) => entry !== undefined)
      ? entries
      : undefined;
  }
  if (isPlainValueObject(held) && isPlainValueObject(proposed)) {
    template?.materializeChildren?.();
    const declared = template && groupNamedStorageEntries([template]);
    const keys = Object.keys(proposed);
    if (!onlySupplied)
      for (const key of Object.keys(held))
        if (!hasOwnProperty(proposed, key)) keys.push(key);
    const entries: [string, ModelValue][] = [];
    for (const key of keys) {
      const child = declared?.get(key)?.[0].node;
      const hasHeld = hasOwnProperty(held, key);
      if (
        !hasHeld &&
        isPlainValueObject(owner) &&
        !hasOwnProperty(owner, key) &&
        !child
      )
        continue;
      const value = mergeLoadValues(
        hasHeld ? held[key] : undefined,
        hasOwnProperty(proposed, key) ? proposed[key] : undefined,
        [...path, key],
        child,
        policy,
      );
      if (!onlySupplied || value !== undefined) entries.push([key, value]);
    }
    return !onlySupplied || entries.length
      ? Object.fromEntries(entries)
      : undefined;
  }
  return onlySupplied ? undefined : held;
}
