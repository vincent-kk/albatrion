import type { Form } from '../../../../../structures/state/types/form';
import { buildOutput } from '../../../../../structures/state/utils/readings/buildOutput';

/**
 * Rebuilds the marked containers produced inside a loop component, deepest first, so a container reads its rebuilt
 * children (MODEL 222: a container produced inside the component is rebuilt before a member reads it; MODEL 140, the
 * output of a container is OUT(c)). Allocates one sorted copy of `dirty` per call (at most the component's containers);
 * the depth order is not kept elsewhere, and the sort keeps the marking order between containers of equal depth.
 * @param form - The mounted form; writes `solved` of each marked container (undefined when the container is not live).
 * @param dirty - The marked containers; emptied.
 */
export function rebuildBoxes(form: Form, dirty: Set<number>) {
  const list = [...dirty].sort((left, right) => form.depth[right] - form.depth[left]);
  for (const id of list)
    form.solved[id] = form.live[id] ? buildOutput(form, id) : undefined;
  dirty.clear();
}
