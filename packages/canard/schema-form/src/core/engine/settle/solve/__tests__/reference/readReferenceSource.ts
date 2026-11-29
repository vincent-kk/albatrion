import { isArray } from '@winglet/common-utils/filter';

import { arraySlots } from '../../../../__tests__/step-reference/arraySlots';
import { keptSource } from '../../../../__tests__/step-reference/keptSource';
import { selectedContainer } from '../../../../__tests__/step-reference/selectedContainer';
import type {
  Field,
  Reading,
} from '../../../../__tests__/step-reference/types';
import type { BlueprintNode } from '../../../../blueprint';
import type { FieldPath } from '../../../types/address';
import type { FieldSource } from '../../../types/sourceState';
import { isModelValue } from '../../utils/source/isModelValue';

/**
 * Transfer one reference slot's raw contents without reading its published value.
 * @param field - Addressed reference slot
 * @param reading - Reference's last selected kinds, used only to bind the retained container
 * @param template - Corresponding engine blueprint template
 * @param path - Field address distinguishing a property from an array index
 * @param slot - Stable engine slot identifier created by the adapter
 * @param parent - Previously bound owner, when this is a child slot
 * @returns Store source admissible to the pure engine input
 */
export const readReferenceSource = (
  field: Field,
  reading: Reading | undefined,
  template: BlueprintNode,
  path: FieldPath,
  slot: string,
  parent?: FieldSource,
): FieldSource => {
  const raw = keptSource(field.slot, true, selectedContainer(reading?.types));
  if (!isModelValue(raw))
    throw new Error('Reference source is outside the model value domain');
  const length = field.slot.itemCount;
  const items = arraySlots(field.slot);
  const array =
    length === undefined || !isArray(raw)
      ? undefined
      : {
          length,
          rawExtras: Array.from({ length }, (_, index) => index)
            .filter((index) => !items.has(String(index)))
            .map((index) => ({ index, value: raw[index] })),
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
  };
};
