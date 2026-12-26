import { CELL } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { enqueueReaders } from './enqueueReaders';

/**
 * Queue what reads an address no field shows. A position cell keeps reading as absent there, so what reads the address
 * through the cell is queued as well.
 * @param state - The state; the readers join their queues.
 * @param id - An occurrence at the address.
 */
export function enqueueAddressReaders(state: State, id: number): void {
  enqueueReaders(state, id);
  for (const reader of state.extReaders[id] ?? [])
    if (state.kind[reader] === CELL) enqueueReaders(state, reader);
}
