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
  const own = [
    ...(template.readers[local] ?? []),
    ...(template.rawReaders?.get(local) ?? []),
  ];
  return [
    ...own.map((reader) => instance[reader]),
    ...(state.extReaders[id] ?? []),
  ];
}
