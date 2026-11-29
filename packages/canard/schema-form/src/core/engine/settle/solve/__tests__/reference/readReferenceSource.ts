import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import { arraySlots } from '../../../../__tests__/step-reference/arraySlots';
import { keptSource } from '../../../../__tests__/step-reference/keptSource';
import type { Field } from '../../../../__tests__/step-reference/types';
import type { BlueprintNode } from '../../../../blueprint';
import type { FieldPath } from '../../../types/address';
import type { ModelValue } from '../../../types/modelData';
import type { FieldSource } from '../../../types/sourceState';
import { isModelValue } from '../../utils/source/isModelValue';

/**
 * Transfer one reference slot's raw contents without reading its published value.
 * @param field - Addressed reference slot
 * @param template - Corresponding engine blueprint template
 * @param path - Field address distinguishing a property from an array index
 * @param slot - Stable engine slot identifier created by the adapter
 * @param parent - Previously bound owner, when this is a child slot
 * @returns Store source admissible to the pure engine input
 */
export const readReferenceSource = (
  field: Field,
  template: BlueprintNode,
  path: FieldPath,
  slot: string,
  parent?: FieldSource,
): FieldSource => {
  const raw = keptSource(field.slot, true);
  const retainedArray = field.slot.itemChildren
    ? keptSource(field.slot, true, 'array')
    : raw;
  const retainedObject = field.slot.itemChildren
    ? keptSource(field.slot, true, 'object')
    : undefined;
  if (
    !isModelValue(raw) ||
    !isModelValue(retainedArray) ||
    !isModelValue(retainedObject)
  )
    throw new Error('Reference source is outside the model value domain');
  const length = field.slot.itemCount;
  const items = arraySlots(field.slot);
  const array =
    length === undefined || !isArray(retainedArray)
      ? undefined
      : {
          length,
          rawExtras: Array.from({ length }, (_, index) => index)
            .filter((index) => !items.has(String(index)))
            .map((index) => ({ index, value: retainedArray[index] })),
        };
  return {
    slot,
    parentSlot: parent?.slot,
    path,
    instance: field.slot.instance,
    parent: parent?.instance,
    template: template.id,
    hasSource: raw !== undefined,
    value: raw,
    array,
    retainedContainers: field.slot.itemChildren && {
      object: isPlainObject<Readonly<Record<string, ModelValue>>>(
        retainedObject,
      )
        ? retainedObject
        : undefined,
      array: isArray(retainedArray) ? retainedArray : undefined,
    },
  };
};
