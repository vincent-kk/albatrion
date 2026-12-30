import type { OccurrenceRef } from '../../../../../structures/contract/types/calculator';
import type { OperationScope } from '../../../../../structures/state/types/operationScope';
import type { EngineState } from '../../../../../structures/state/types/engineState';
import type { State } from '../../../../../structures/state/types/state';

/** What a field that goes on under a new lifetime had in the one that ended. */
interface FormerField {
  /** The ended lifetime. */
  readonly ref: OccurrenceRef;
  /** Whether it was in a type conflict. */
  readonly hasTypeConflict: boolean;
}

/**
 * Index the lifetimes that ended in the operation by the address slot of their field. A field that is live there after the
 * operation under another type of node, or whose row moved into another template, is the same field and goes on.
 * This is the only answer to which field a new lifetime was before the input.
 * @param engineState - The tables before the operation, which still hold the ended lifetimes.
 * @param state - The core state after the operation.
 * @param departures - The ended lifetimes.
 * @returns A reader of the field that an occurrence whose lifetime began in the operation goes on with, undefined for a new field;
 *   no reader where nothing ended, so a load asks nothing for its fields.
 */
export function indexFormerFields(
  { readings, idOf }: EngineState,
  { slot, work }: State,
  departures: OperationScope['departures'],
): ((id: number) => FormerField | undefined) | undefined {
  if (!departures.length) return undefined;
  const fields = new Map<number, FormerField>();
  for (const { ref } of departures)
    fields.set(slot[idOf.get(ref)!], {
      ref,
      hasTypeConflict: readings.get(ref)?.hasTypeConflict === true,
    });
  // The row of a field that moved into another template had another slot before.
  return (id) => fields.get(work.formerSlots.get(slot[id]) ?? slot[id]);
}
