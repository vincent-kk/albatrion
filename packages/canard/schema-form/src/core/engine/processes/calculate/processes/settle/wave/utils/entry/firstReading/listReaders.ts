import type { State } from '../../../../../../structures/state/types/state';

/**
 * List what reads an occurrence: the readers in its own instance and those registered from other instances.
 * @param state - The state; read only.
 * @param id - The occurrence.
 * @returns The readers, possibly with repetitions.
 */
export function listReaders(state: State, id: number): number[] {
  const instance = state.instanceMap[id];
  const slot = state.slot[id];
  const readers = state.template[id].readers[state.local[id]] ?? [];
  return [
    ...readers.map((reader) => instance[reader]),
    ...(state.extReaders[id] ?? []),
    ...(slot === id ? [] : (state.extReaders[slot] ?? [])),
  ];
}
