import type { Form } from '../../../../structures/state/types/form';
import { restoreAside } from '../../utils/presence/restoreAside';
import { retireAsideItems } from './resolveAsides/retireAsideItems';

/**
 * Decide every set-aside subtree once at the commit checkpoint (MODEL 84): it is discarded when an instance of a
 * node type other than the address's entry holder is live there at commit; otherwise its sources and holders return.
 * @param form - The mounted form at commit. Restores the surviving asides through `restoreAside` and empties
 * `form.asides`.
 */
export function resolveAsides(form: Form) {
  const asides = form.asides;
  for (let index = asides.length - 1; index >= 0; index--) {
    const aside = asides[index];
    const id = aside.entering;
    const graph = form.template[id];
    const local = form.local[id];
    const mu = form.instanceMap[id];
    const list = [...(graph.twinsBefore[local] ?? []), local, ...(graph.twinsAfter[local] ?? [])];
    let other = false;
    for (const twin of list)
      if (form.live[mu[twin]] && graph.ntype[twin] !== aside.entry)
        other = true;
    if (other) retireAsideItems(form, aside);
    else restoreAside(form, aside, true);
  }
  asides.length = 0;
}
