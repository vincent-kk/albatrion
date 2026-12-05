import type { ModelValue } from '../../types/modelData';
import { isPlainValueObject } from '../readings/isPlainValueObject';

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
 * @param mergeKey - Optional recursive merge using bound child fields
 * @returns Merged object, or the patch itself when it is not a plain object
 */
export function mergeObjectValue(
  previous: ModelValue,
  patch: ModelObject,
  mergeKey?: MergeKey,
): ModelObject;
export function mergeObjectValue(
  previous: ModelValue,
  patch: ModelValue,
  mergeKey?: MergeKey,
): ModelValue;
export function mergeObjectValue(
  previous: ModelValue,
  patch: ModelValue,
  mergeKey?: MergeKey,
): ModelValue {
  if (!isPlainValueObject(patch)) return patch;
  const base = isPlainValueObject(previous) ? previous : {};
  const keys = Object.getOwnPropertyNames(patch);
  const merged = {
    ...base,
    ...Object.fromEntries(
      keys.map((key) => [
        key,
        mergeKey
          ? mergeKey(base[key], patch[key], key)
          : mergeObjectValue(base[key], patch[key]),
      ]),
    ),
  };
  for (const key of keys) if (merged[key] === undefined) delete merged[key];
  return merged;
}
