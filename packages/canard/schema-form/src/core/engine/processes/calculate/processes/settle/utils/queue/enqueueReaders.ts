import type { State } from '../../../../structures/state/types/state';
import { enqueue } from './enqueue';

/**
 * Queue every reader of an occurrence: its template's readers in the same instance, and the readers registered
 * from item instances of an enclosed template.
 * @param state - The state; queues through `enqueue`.
 * @param id - An occurrence id whose read value changed.
 */
export function enqueueReaders(state: State, id: number) {
  const readers = state.template[id].readers[state.local[id]];
  const instanceMap = state.instanceMap[id];
  if (readers !== undefined)
    for (let readerIndex = 0; readerIndex < readers.length; readerIndex++) enqueue(state, instanceMap[readers[readerIndex]]);
  const outer = state.extReaders[id];
  if (outer !== undefined) for (const dependency of outer) enqueue(state, dependency);
}
