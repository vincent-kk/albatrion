import {
  omitTrailingEmptyArray,
} from '@/schema-form/core/engine/foundations/utils/projection/omitTrailingEmptyArray';

import { ARRAY } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { Form } from '../../../../../../structures/state/types/form';
import { listChanged } from '../../../../utils/cells/listChanged';
import { markRuleTouched } from '../../../../utils/queue/markRuleTouched';

/**
 * Reach the subscribers at the positions a projection has exposed or hidden (MODEL 140, 266).
 * @param form - The completed solution at the observation boundary.
 * @param id - The changed array.
 * @param previous - Its earlier local value.
 * @param value - Its current local value.
 */
export function markProjectionInterval(form: Form, id: number, previous: unknown, value: unknown): void {
  if (!form.template[id].trimmedOutputs?.has(form.local[id]) || form.kind[id] !== ARRAY || !Array.isArray(previous) || !Array.isArray(value)) return;
  const before = omitTrailingEmptyArray(previous).length;
  const after = omitTrailingEmptyArray(value).length;
  const items = form.items[id]!;
  for (let index = Math.min(before, after); index < Math.max(before, after) && index < items.length; index++) {
    listChanged(form, items[index]);
    markProjectedRules(form, items[index]);
  }
}

/** Reach handlers only through live subtrees that can contain a subscription. */
function markProjectedRules(form: Form, id: number): void {
  const graph = form.template[id];
  const local = form.local[id];
  if (!form.live[id] || !graph.injectionReach?.has(local)) return;
  if (graph.injectionRules?.has(local)) markRuleTouched(form, id);
  if (form.kind[id] === ARRAY) for (const child of form.items[id]!) markProjectedRules(form, child);
  else for (const child of graph.children[local]) markProjectedRules(form, form.instanceMap[id][child]);
}
