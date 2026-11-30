import { joinPointer } from '@/schema-form/helpers/jsonPointer';

import type { FieldNodeRecord } from '../../../record';
import { FieldNodeState } from '../../../types/state';
import type { ExitResolver } from '../../types/commit';
import type { SettlementState } from '../../types/settlementState';
import { EMPTY_FIELD_MEMORY } from './emptyFieldMemory';
import { indexLiveRecords } from './indexLiveRecords';
import { isModelValue } from './isModelValue';

/**
 * Read externally managed interaction flags and resolver registrations before the operation.
 * @param root - Mounted node records, including changes made through the interaction API
 * @param state - Lifetime-owned memory and options corresponding to these records
 */
export function syncRecordInteraction<Self extends FieldNodeRecord<Self>>(
  root: Self,
  state: SettlementState,
): void {
  const runtime = root.runtime;
  const records = indexLiveRecords(root);
  const resolvers: ExitResolver[] = [];
  for (const [instance, field] of state.baseline.fields) {
    const node = records.get(joinPointer(field.path.map(String)));
    if (!node) continue;
    const memory = state.memory.get(instance) ?? EMPTY_FIELD_MEMORY;
    const isEdited = node.__state__[FieldNodeState.Edited] === true;
    const isTouched = node.__state__[FieldNodeState.Touched] === true;
    if (memory.isEdited !== isEdited || memory.isTouched !== isTouched)
      state.memory.set(instance, { ...memory, isEdited, isTouched });
    for (const registered of runtime.inactiveListeners?.get(node) ?? [])
      resolvers.push({
        instance,
        resolver: (value, context) => {
          const proposed = registered(value, context);
          return isModelValue(proposed) ? proposed : undefined;
        },
      });
  }
  state.resolvers = resolvers;
  state.disableAutomaticWrites = runtime.disableAutomaticWrites === true;
  state.unsetOnInactive = runtime.unsetOnInactive === true;
}
