import { isPlainObject } from '@winglet/common-utils/filter';

import type { BlueprintNode } from '../../../blueprint';
import type { ModelValue } from '../../types/modelData';
import { groupNamedStorageEntries } from '../sources/groupNamedStorageEntries';

/** Named entries of a plain model object. */
type ModelObject = Readonly<Record<string, ModelValue>>;

/**
 * Overlay the keys named by an object patch, replacing arrays and scalars whole.
 * @param previous - Base of the comparison or stored value
 * @param patch - Raw merge input with the explicitly supplied keys
 * @param layouts - Authored routes, when the object has a schema binding
 * @returns Merged value, or the patch itself for an atomic value
 */
export function mergeObjectValue(
  previous: ModelValue,
  patch: ModelObject,
  layouts?: readonly BlueprintNode[],
): ModelObject;
export function mergeObjectValue(
  previous: ModelValue,
  patch: ModelValue,
  layouts?: readonly BlueprintNode[],
): ModelValue;
export function mergeObjectValue(
  previous: ModelValue,
  patch: ModelValue,
  layouts?: readonly BlueprintNode[],
): ModelValue {
  if (!isPlainObject<ModelObject>(patch)) return patch;
  if (
    layouts?.every(({ strategy }) => strategy === 'terminal') &&
    layouts.some(isAtomicObject)
  )
    return patch;
  const base = isPlainObject<ModelObject>(previous) ? previous : {};
  const branches = layouts?.filter(({ strategy }) => strategy === 'branch');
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
        mergeObjectValue(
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

/**
 * Recognize a terminal object with atomic merge semantics.
 * @param template - Terminal layout reached by the patch
 * @returns Whether the layout replaces the entire object on a merge
 */
function isAtomicObject(template: BlueprintNode): boolean {
  return (
    template.kind === 'object' ||
    template.declarations.some(
      ({ schema }) =>
        typeof schema === 'object' &&
        isPlainObject(schema.options) &&
        schema.options.terminal === true,
    )
  );
}
