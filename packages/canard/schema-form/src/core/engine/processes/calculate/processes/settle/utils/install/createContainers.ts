import { isPlainObject } from '@winglet/common-utils/filter';

import { ARRAY, OBJECT } from '../../../../structures/graph/constants/occurrenceKinds';
import type { Form } from '../../../../structures/state/types/form';
import { markChanged } from '../cells/markChanged';
import { setStored } from '../cells/setStored';
import { setMembers } from '../instances/setMembers';
import { setObjectSource } from './setObjectSource';

/**
 * Give every object ancestor of an occurrence whose stored source is not a plain object a fresh empty object
 * (also for a subtree reset, MODEL 411), so a write below it has somewhere to land. A vacated prefix place on the way
 * becomes a member of its array, with the vacated places before it as members holding `null`, and the array takes a
 * list source when it has none (MODEL 86, 279, 397; the product: `/t/1 = 3` on `['p']` gives `['p', 3]`, on no source
 * `[null, 3]`). The walk stops at an array whose member it reaches, or at any other non-object ancestor.
 *
 * @param form - the mounted form; sets stored sources through `setStored` and member counts through `setMembers`.
 * @param id - the occurrence id the write installs at.
 */
export function createContainers(form: Form, id: number) {
  for (let at = id, up = form.parent[id]; up >= 0; at = up, up = form.parent[up]) {
    if (form.kind[up] === ARRAY) {
      const slot = form.slot[at];
      const position = form.pos[slot];
      if (position < form.members[up] || form.items[up]?.[position] !== slot) return;
      for (let index = form.members[up]; index < position; index++) setStored(form, form.slot[form.items[up]![index]], null);
      setMembers(form, up, position + 1);
      markChanged(form, up);
      if (!Array.isArray(form.stored[form.slot[up]])) setStored(form, form.slot[up], []);
      continue;
    }
    if (form.kind[up] !== OBJECT) return;
    const slot = form.slot[up];
    if (!isPlainObject(form.stored[slot])) setObjectSource(form, up, {});
  }
}
