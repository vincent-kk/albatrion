import { isPlainObject } from '@winglet/common-utils/filter';

import {
  ARRAY,
  SELECTION,
} from '../../../../../../../structures/graph/constants/occurrenceKinds';
import { isField } from '../../../../../../../structures/graph/utils/isField';
import type { ReadDecision } from '../../../../../../../structures/state/types/readDecision';
import type { State } from '../../../../../../../structures/state/types/state';
import { excludesContainer } from '../../../../../../../structures/state/utils/readings/excludesContainer';
import { isExtraKey } from '../../../../../../../structures/state/utils/readings/isExtraKey';
import { isSelectedFacts } from '../../../../../../../structures/state/utils/selections/isSelectedFacts';
import { collectOffered } from '../collectOffered';
import { isUnconditional } from '../isUnconditional';
import type { Layout } from '../listFirstLayout';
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
    if (state.kind[id] !== SELECTION) return;
    const plan = state.template[id].selections!.get(local)!;
    const { key, applied } = collectOffered(state, id, plan, decide);
    layout.set(id, plan.resolve(key, applied));
  });
  visitInstance(state, row, (id) => {
    if (!isField(state.kind[id])) return;
    layout.set(
      id,
      isOpened(state, state.parent[id], layout) &&
        (isNew || !isHeldAsKey(state, id)) &&
        isUnconditional(state, id, decide),
    );
    if (state.kind[id] === ARRAY)
      for (const item of state.items[id]!)
        collectOpenRow(state, item, isNew, decide, layout);
  });
}
/** Tell whether a container shows in a layout with types that let it have something below it. */
function isOpened(state: State, id: number, layout: Layout): boolean {
  if ((layout.get(id) ?? state.live[id]) !== true) return false;
  const plan = state.selectionAt[id];
  const facts = plan && layout.get(state.instanceMap[id][plan.occurrence]);
  return !excludesContainer(
    state,
    id,
    isSelectedFacts(facts) ? facts : undefined,
  );
}
/** Tell whether a moved object brought a name as its own key, which conditions read until the field there appears. */
function isHeldAsKey(state: State, id: number): boolean {
  const parent = state.parent[id];
  const record = state.stored[state.slot[parent]];
  const key = state.template[id].key[state.local[id]];
  return isPlainObject(record) && isExtraKey(state, parent, record, key);
}
