import { ARRAY, OBJECT } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { Form } from '../../../../../structures/state/types/form';

/**
 * Carry originals from a moved item into a new tuple template at matching addresses where the node type survives.
 * @param form - The form whose two template instances still hold their sources.
 * @param previous - The old occurrence at the moved address.
 * @param entering - Its occurrence under the destination template.
 */
export function carryMemberOriginals(form: Form, previous: number, entering: number): void {
  const old = form.template[previous];
  const next = form.template[entering];
  const from = form.local[previous];
  const to = form.local[entering];
  if (old.ntype[from] !== next.ntype[to]) return;
  form.original[entering] = form.original[previous];
  if (form.kind[entering] === ARRAY) {
    const before = form.items[previous]!;
    const after = form.items[entering]!;
    const limit = Math.min(form.members[previous], form.members[entering]);
    for (let index = 0; index < limit; index++) carryMemberOriginals(form, before[index], after[index]);
  } else if (form.kind[entering] === OBJECT) {
    const before = form.instanceMap[previous];
    const after = form.instanceMap[entering];
    for (const child of next.children[to]) {
      const oldChild = old.childByKey[from]!.get(next.key[child])?.[0];
      if (oldChild !== undefined) carryMemberOriginals(form, before[oldChild], after[child]);
    }
  }
}
