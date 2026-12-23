import type { State } from '../../../../../../structures/state/types/state';

/**
 * List what reads an occurrence: the readers in its own instance, those registered from other instances and the
 * conditions that read its source.
 * @param state - The state; read only.
 * @param id - The occurrence.
 * @returns The readers, possibly with repetitions.
 */
export function listReaders(state: State, id: number): number[] {
  const instance = state.instanceMap[id];
  const template = state.template[id];
  const local = state.local[id];
  const slot = state.slot[id];
  const raw = state.template[slot].rawReaders?.get(state.local[slot]) ?? [];
  return [
    ...(template.readers[local] ?? []).map((reader) => instance[reader]),
    ...raw.map((reader) => state.instanceMap[slot][reader]),
    ...(state.extReaders[id] ?? []),
  ];
}
