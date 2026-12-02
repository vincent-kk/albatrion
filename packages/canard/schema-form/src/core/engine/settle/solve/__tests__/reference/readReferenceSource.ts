import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import { arraySlots } from '../../../../__tests__/step-reference/arraySlots';
import { keptSource } from '../../../../__tests__/step-reference/keptSource';
import type { Field } from '../../../../__tests__/step-reference/types';
import type { BlueprintNode } from '../../../../blueprint';
import type { FieldPath } from '../../../types/address';
import type { ModelValue } from '../../../types/modelData';
import type { FieldSource } from '../../../types/sourceState';
import { isModelValue } from '../../../utils/readings/isModelValue';

/**
 * Transfer one reference slot without copying installed child payloads into its parent.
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
  const address = {
    slot,
    parentSlot: parent?.slot,
    path,
    instance: field.slot.instance,
    parent: parent?.instance,
    template: template.id,
    nodeType: field.slot.nodeType,
    lastStrategy: field.slot.lastStrategy,
  };
  const raw = field.slot.raw;
  if (!isModelValue(raw))
    throw new Error('Reference source is outside the model value domain');
  if (field.slot.isOpaque || template.strategyCapability.kind === 'terminal') {
    const value = keptSource(field.slot, true);
    if (!isModelValue(value))
      throw new Error('Reference source is outside the model value domain');
    return { ...address, value };
  }
  const object = field.slot.itemChildren ? field.slot.objectSource : raw;
  const length = field.slot.itemCount;
  const items = arraySlots(field.slot);
  const extras = isArray(raw) ? raw : [];
  return {
    ...address,
    storage: 'split',
    value: raw === null || typeof raw !== 'object' ? raw : undefined,
    rawContainer: isArray(raw)
      ? 'array'
      : isPlainObject(raw)
        ? 'object'
        : undefined,
    object: isPlainObject<Readonly<Record<string, ModelValue>>>(object)
      ? object
      : undefined,
    array:
      length === undefined
        ? undefined
        : {
            length,
            rawExtras: Array.from({ length }, (_, index) => index)
              .filter(
                (index) =>
                  !items.has(String(index)) && extras[index] !== undefined,
              )
              .map((index) => ({ index, value: extras[index] })),
          },
  };
};
