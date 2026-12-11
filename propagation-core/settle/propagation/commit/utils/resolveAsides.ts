import type { Form } from '../../types/form';
import { restoreAside } from '../../utils/presence/restoreAside';

/**
 * Decide every set-aside subtree once at the commit checkpoint (MODEL 84): it is discarded when an instance of a
 * node type other than the address's entry holder is live there at commit; otherwise its sources and holders return.
 * @param form - The mounted form at commit. Restores the surviving asides through `restoreAside` and empties
 * `form.asides`.
 */
export function resolveAsides(form: Form) {
  const asides = form.asides;
  for (let k = asides.length - 1; k >= 0; k--) {
    const aside = asides[k];
    const id = aside.entering;
    const up = form.parent[id];
    const mu = form.inst[up];
    const list = form.tmpl[up].childByKey[form.local[up]]!.get(
      form.tmpl[id].key[form.local[id]],
    )!;
    let other = false;
    for (const twin of list)
      if (form.live[mu[twin]] && form.tmpl[up].ntype[twin] !== aside.entry)
        other = true;
    if (!other) restoreAside(form, aside, true);
  }
  asides.length = 0;
}
