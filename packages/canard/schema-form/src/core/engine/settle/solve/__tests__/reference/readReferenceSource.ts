import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import { arraySlots } from '../../../../__tests__/step-reference/arraySlots';
import { keptSource } from '../../../../__tests__/step-reference/keptSource';
import type { Field } from '../../../../__tests__/step-reference/types';
import type { BlueprintNode } from '../../../../blueprint';
import type { FieldPath } from '../../../types/address';
import type { ModelValue } from '../../../types/modelData';
import type { FieldSource } from '../../../types/sourceState';
import { withOwnSource } from '../../../utils/sources/withOwnSource';
import {
  CYCLIC_INPUT,
  copyCallerInput,
} from '../../../utils/writes/copyCallerInput';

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
  const raw = copyCallerInput(field.slot.raw);
  if (raw === CYCLIC_INPUT)
    throw new Error('Reference source is outside the model value domain');
  if (field.slot.isOpaque || template.strategyCapability.kind === 'terminal') {
    const value = copyCallerInput(keptSource(field.slot, true));
    if (value === CYCLIC_INPUT)
      throw new Error('Reference source is outside the model value domain');
    return { ...address, value };
  }
  const length = field.slot.itemCount;
  const items = arraySlots(field.slot);
  const binding = { ...address, value: undefined };
  const positions = Math.max(
    0,
    ...[...items.keys()].map((key) => Number(key) + 1).filter(Number.isFinite),
  );
  const retainedItemCount = field.slot.retainedItemCount;
  if (isPlainObject<Readonly<Record<string, ModelValue>>>(raw))
    return withOwnSource(
      binding,
      {
        storage: 'split',
        rawContainer: 'object',
        object: raw,
        value: undefined,
      },
      positions,
    );
  if (isArray(raw) && length !== undefined)
    return withOwnSource(
      binding,
      {
        storage: 'split',
        rawContainer: 'array',
        value: undefined,
        array: {
          length,
          rawExtras: Array.from({ length }, (_, index) => index)
            .filter(
              (index) => !items.has(String(index)) && raw[index] !== undefined,
            )
            .map((index) => ({ index, value: raw[index] })),
        },
      },
      positions,
      retainedItemCount,
    );
  return withOwnSource(
    binding,
    {
      storage: 'split',
      value: raw === null || typeof raw !== 'object' ? raw : undefined,
    },
    positions,
    retainedItemCount,
  );
};
