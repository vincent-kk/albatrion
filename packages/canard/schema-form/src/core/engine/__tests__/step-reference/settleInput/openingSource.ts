import { createSlot } from '../createSlot';
import type { Field, Reading, Slot, Value } from '../types';
import { writeSource } from '../writeSource';

/** The terminal input distributed once to an operation-local branch. */
export interface OpeningSource {
  /** Address of the surviving or readmitted host. */
  path: string;
  /** Host lifetime shared between its opaque and split representations. */
  instance: number;
  /** Raw spelling retained for the terminal representation and entry protection. */
  source: Value;
  /** Exact payload to reinstall if this opening does not commit. */
  terminalSource: Value;
}

/**
 * Give a selected opening its working child slots without resetting the host.
 * @param field - Opaque host whose candidate has the same node type.
 * @param reading - Working branch reading used to choose the storage layout.
 * @param allocate - Allocates the appearing child slots.
 * @param openingSources - Exact portions given to the entering child slots
 * @returns The original opaque source used for protection and rollback.
 */
export function openingSource(
  field: Field,
  reading: Reading,
  allocate: () => number,
  openingSources: WeakMap<Slot, Value>,
): OpeningSource {
  const { path, slot, template } = field;
  const source = slot.raw;
  delete slot.isOpaque;
  createSlot(template, allocate, slot.lineage, slot);
  writeSource(
    slot,
    template,
    { path: '', value: source },
    {
      before: new Map([['', reading]]),
      allocate,
      lineage: slot.lineage,
      openingSources,
    },
  );
  return { path, instance: slot.instance, source, terminalSource: source };
}
