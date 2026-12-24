import { isPlainObject } from '@winglet/common-utils/filter';

import {
  ARRAY,
  SELECTION,
} from '../../../../../../../structures/graph/constants/occurrenceKinds';
import { isField } from '../../../../../../../structures/graph/utils/isField';
import type { State } from '../../../../../../../structures/state/types/state';
import { isExtraKey } from '../../../../../../../structures/state/utils/readings/isExtraKey';
import { collectOffered } from '../collectOffered';
import { isUnconditional } from '../isUnconditional';
import type { Layout } from '../listFirstLayout';
import type { ReadDecision } from '../readFormerDecision';
import { visitInstance } from '../visitInstance';

/**
 * Show the open fields of one row and of the rows in it.
 * @param state - The state after the input was installed; read only.
 * @param row - The row.
 * @param isNew - Whether the input added it.
 * @param decide - Reads the conditions; the ones of the outermost row have no decision.
 * @param layout - Gains what the row shows, a field after its parent.
 */
export function collectOpenRow(
  state: State,
  row: number,
  isNew: boolean,
  decide: ReadDecision,
  layout: Layout,
): void {
  visitInstance(state, row, (id, local) => {
    const kind = state.kind[id];
    if (kind === SELECTION) {
      const plan = state.template[id].selections!.get(local)!;
      const { key, applied } = collectOffered(state, id, plan, decide);
      layout.set(id, plan.resolve(key, applied));
    }
    if (!isField(kind)) return;
    const parent = state.parent[id];
    const isOpen = layout.get(parent) ?? state.live[parent];
    layout.set(
      id,
      isOpen === true &&
        (isNew || !isHeldAsKey(state, id)) &&
        isUnconditional(state, id, decide),
    );
    if (kind === ARRAY)
      for (const item of state.items[id]!)
        collectOpenRow(state, item, isNew, decide, layout);
  });
}
/** Tell whether a moved object brought a name as its own key, which conditions read until the field there appears. */
function isHeldAsKey(state: State, id: number): boolean {
  const parent = state.parent[id];
  const record = state.stored[state.slot[parent]];
  const key = state.template[id].key[state.local[id]];
  return isPlainObject(record) && isExtraKey(state, parent, record, key);
}
