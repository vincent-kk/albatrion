import { LEAF } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { buildOutput } from '../../../../../structures/state/utils/readings/buildOutput';
import { projectOutput } from '../../../../../structures/state/utils/readings/projectOutput';
import { collectProjectionChildren } from './readRootProjection/collectProjectionChildren';
import { markProjectionInterval } from './readRootProjection/markProjectionInterval';
import { patchProjection } from './readRootProjection/patchProjection';

/**
 * Bring the projection of the root output up to date before the handlers of a wave observe it.
 * @param state - The state at the start of a wave; consumes the outputs that changed since the last projection.
 * @returns The complete root output, built without mutating an earlier observation.
 */
export function readRootProjection(state: State): unknown {
  const { output } = state.injections!;
  const dirty = state.injections!.dirty!;
  const children = collectProjectionChildren(dirty, state.parent);
  const resolved = new Set<number>();
  const read = (id: number): unknown => {
    if (!state.live[id]) return undefined;
    if (state.kind[id] === LEAF) return state.solved[id];
    const previous = output.has(id) ? output.get(id) : state.published[id];
    if (
      resolved.has(id) ||
      (previous !== undefined && !dirty.has(id) && !children.has(id))
    )
      return previous;
    const place = (_form: State, child: number) =>
      _form.placeChild[child](_form, child, read);
    const reached = children.get(id);
    const next =
      !dirty.has(id) && reached
        ? patchProjection(state, previous, reached, place)
        : undefined;
    const value = next ?? buildOutput(state, id, read);
    if (state.graph.hasMaskedInjections)
      markProjectionInterval(state, id, previous, value);
    output.set(id, value);
    resolved.add(id);
    return value;
  };
  const value = read(0);
  const root = projectOutput(state, 0, value);
  dirty.clear();
  return root;
}
