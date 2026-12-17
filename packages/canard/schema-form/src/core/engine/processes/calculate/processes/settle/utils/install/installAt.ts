import type { State } from '../../../../structures/state/types/state';
import { boundSuppliedWrite } from './boundSuppliedWrite';
import { createContainers } from './createContainers';

/**
 * Install a value at an occurrence by a caller write, a default fill, an injection or a group member write
 * (MODEL 84): every ancestor slot whose stored source is not a plain object takes a fresh empty object, then the
 * value goes into the stored sources. A derived evaluation is not an install and creates no containers.
 *
 * @param state - the mounted form; writes stored sources, journaled, and may create or retire items.
 * @param id - the occurrence id written.
 * @param value - the value to install; undefined clears the source.
 * @param whole - true for a whole write, which sets the keys it names, clears the sources of live descendants it
 * does not name, keeps those of fields that are not live (MODEL How a write is judged) and makes live derived
 * descendants stale.
 * @param origin - The supplying reaction's address and declaration, when applicable.
 */
export function installAt(
  state: State,
  id: number,
  value: unknown,
  whole: boolean,
  origin?: { sourcePath: string; schemaPath: string },
) {
  createContainers(state, id);
  const supplied = state.graph.hasRecursiveLayout ? boundSuppliedWrite(state, id, value, origin) : value;
  state.installValue[id](state, id, supplied, whole);
}
