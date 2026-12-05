import type { InstanceId } from '../../../types/address';
import type { FieldMemory } from '../../../types/fieldMemory';
import type { StoreOverlay } from '../../../utils/sources/StoreOverlay';
import { EMPTY_FIELD_MEMORY } from '../../../utils/modelState/emptyFieldMemory';

/**
 * Remember the effective default taken by one field lifetime.
 * @param memory - Active settlement checkpoint memory
 * @param instance - Lifetime whose default supplied a write
 */
export function keepDefaultMark(
  memory: StoreOverlay<InstanceId, FieldMemory>,
  instance: InstanceId,
): void {
  memory.set(instance, {
    ...(memory.get(instance) ?? EMPTY_FIELD_MEMORY),
    hasTakenDefault: true,
  });
}
