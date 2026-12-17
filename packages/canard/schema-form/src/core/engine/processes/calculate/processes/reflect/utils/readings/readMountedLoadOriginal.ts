import type { FieldNodeRecord } from '../../../../../../structures/record';
import { readBoundEngine } from '../../../../structures/binding/utils/readBoundEngine';
import { getLoadValue } from './getLoadValue';
import { readLoadSegments } from './readLoadSegments';

/**
 * Read the load original using the record's lifetime and its current address.
 * @param node - Mounted or prepared record whose detached reads its caller handles.
 * @returns The original value, including absence.
 */
export function readMountedLoadOriginal<Self extends FieldNodeRecord<Self>>(
  node: Self,
): unknown {
  const state = readBoundEngine(node);
  const segments = readLoadSegments(node);
  if (!state || !state.engine.read(state.engine.rootRef))
    return getLoadValue(node.runtime.loadSnapshot, node.path, segments);
  const { engine, binding } = state;
  const ref = binding.refs.get(node);
  if (ref !== undefined && engine.read(ref) !== undefined)
    return engine.readOriginal(ref);
  return getLoadValue(engine.readOriginal(engine.rootRef), node.path, segments);
}
