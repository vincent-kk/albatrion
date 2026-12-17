import { LEAF } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { Form } from '../../../../../structures/state/types/form';
import { buildOutput } from '../../../../../structures/state/utils/readings/buildOutput';
import { collectProjectionChildren } from './readLayerProjection/collectProjectionChildren';
import { markProjectionInterval } from './readLayerProjection/markProjectionInterval';
import { patchProjection } from './readLayerProjection/utils/patchProjection';

/**
 * Refresh the reached part of the root-output projection before the layer observes it (MODEL 266, 268).
 * @param form - The completed Solve; consumes its accumulated output deltas.
 * @returns The complete root output, built without mutating an earlier observation.
 */
export function readLayerProjection(form: Form): unknown {
  const { dirty, output } = form.injections!;
  const children = collectProjectionChildren(dirty, form.parent);
  const resolved = new Set<number>();
  const read = (id: number): unknown => {
    if (!form.live[id]) return undefined;
    if (form.kind[id] === LEAF) return form.solved[id];
    const previous = output.has(id) ? output.get(id) : form.published[id];
    if (resolved.has(id) || (previous !== undefined && !dirty.has(id) && !children.has(id))) return previous;
    const place = (_form: Form, child: number) => _form.placeChild[child](_form, child, read);
    const reached = children.get(id);
    const next = !dirty.has(id) && reached
      ? patchProjection(form, previous, reached, place)
      : undefined;
    const value = next ?? buildOutput(form, id, read);
    if (form.graph.hasMaskedInjections) markProjectionInterval(form, id, previous, value);
    output.set(id, value);
    resolved.add(id);
    return value;
  };
  const value = read(0);
  const root = form.template[0].trimmedOutputs?.get(form.local[0])?.(value) ?? value;
  dirty.clear();
  return root;
}
