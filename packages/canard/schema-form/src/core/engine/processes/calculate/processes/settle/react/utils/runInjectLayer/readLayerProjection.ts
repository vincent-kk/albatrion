import { LEAF } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { buildOutput } from '../../../../../structures/state/utils/readings/buildOutput';
import { lacksOwnReading } from '../../../../../structures/state/utils/readings/lacksOwnReading';
import { collectProjectionChildren } from './readLayerProjection/collectProjectionChildren';
import { markProjectionInterval } from './readLayerProjection/markProjectionInterval';
import { patchProjection } from './readLayerProjection/utils/patchProjection';

/**
 * Refresh the reached part of the root-output projection before the layer observes it.
 * @param state - The completed Solve; consumes its accumulated output deltas.
 * @returns The complete root output, built without mutating an earlier observation.
 */
export function readLayerProjection(state: State): unknown {
  const { dirty, output } = state.injections!;
  const children = collectProjectionChildren(dirty, state.parent);
  const resolved = new Set<number>();
  const read = (id: number): unknown => {
    if (!state.live[id]) return undefined;
    if (state.kind[id] === LEAF) return state.solved[id];
    const previous = output.has(id) ? output.get(id) : state.published[id];
    if (resolved.has(id) || (previous !== undefined && !dirty.has(id) && !children.has(id))) return previous;
    const place = (_form: State, child: number) => _form.placeChild[child](_form, child, read);
    const reached = children.get(id);
    const next = !dirty.has(id) && reached && !lacksOwnReading(state, id)
      ? patchProjection(state, previous, reached, place)
      : undefined;
    const value = next ?? buildOutput(state, id, read);
    if (state.graph.hasMaskedInjections) markProjectionInterval(state, id, previous, value);
    output.set(id, value);
    resolved.add(id);
    return value;
  };
  const value = read(0);
  const root = state.template[0].trimmedOutputs?.get(state.local[0])?.(value) ?? value;
  dirty.clear();
  return root;
}
