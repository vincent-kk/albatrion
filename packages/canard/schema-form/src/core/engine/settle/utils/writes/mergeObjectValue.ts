import { isPlainObject } from '@winglet/common-utils/filter';

import type { BlueprintNode } from '../../../blueprint';
import type { ModelValue } from '../../types/modelData';
import { groupNamedStorageEntries } from '../sources/groupNamedStorageEntries';

/** Named entries of a plain model object. */
type ModelObject = Readonly<Record<string, ModelValue>>;

/** Override the recursive merge for a key with an engine binding. */
type MergeKey = (
  previous: ModelValue,
  patch: ModelValue,
  key: string,
) => ModelValue;

/**
 * Overlay the keys named by an object patch, replacing arrays and scalars whole.
 * @param previous - Base of the comparison or stored value
 * @param patch - Raw merge input with the explicitly supplied keys
 * @param layouts - Authored routes, when the object has a schema binding
 * @param mergeKey - Optional recursive merge using bound child fields
 * @returns Merged object, or the patch itself when it is not a plain object
 */
export function mergeObjectValue(
  previous: ModelValue,
  patch: ModelObject,
  layouts?: readonly BlueprintNode[],
  mergeKey?: MergeKey,
): ModelObject;
export function mergeObjectValue(
  previous: ModelValue,
  patch: ModelValue,
  layouts?: readonly BlueprintNode[],
  mergeKey?: MergeKey,
): ModelValue;
export function mergeObjectValue(
  previous: ModelValue,
  patch: ModelValue,
  layouts?: readonly BlueprintNode[],
  mergeKey?: MergeKey,
): ModelValue {
  if (!isPlainObject<ModelObject>(patch)) return patch;
  const base = isPlainObject<ModelObject>(previous) ? previous : {};
  const branches = mergeKey
    ? undefined
    : layouts?.filter(({ strategy }) => strategy === 'branch');
  for (const branch of branches ?? []) branch.materializeChildren?.();
  const entries = branches?.length
    ? groupNamedStorageEntries(branches)
    : undefined;
  const keys = Object.getOwnPropertyNames(patch);
  const merged = {
    ...base,
    ...Object.fromEntries(
      keys.map((key) => [
        key,
        mergeKey
          ? mergeKey(base[key], patch[key], key)
          : mergeObjectValue(
              base[key],
              patch[key],
              entries?.get(key)?.map(({ node }) => node),
            ),
      ]),
    ),
  };
  for (const key of keys) if (merged[key] === undefined) delete merged[key];
  return merged;
}
