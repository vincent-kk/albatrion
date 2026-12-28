import {
  ARRAY,
  OBJECT,
} from '../../../../../../../structures/graph/constants/occurrenceKinds';
import { isField } from '../../../../../../../structures/graph/utils/isField';
import type { ReadDecision } from '../../../../../../../structures/state/types/readDecision';
import type { State } from '../../../../../../../structures/state/types/state';
import type { Layout } from '../listFirstLayout';
import type { Arrival } from '../types/arrival';
import { findFormer } from './findFormer';
import { hadField } from './hadField';
import { isOffered } from './isOffered';
import { showSelection } from './showSelection';
import { wasShown } from './wasShown';

/**
 * List what shows at an address of what the input brought, and below it.
 * @param state - The state; read only.
 * @param arrival - What the input brought.
 * @param local - A coordinate at the address. Only the first one of the address is followed.
 * @param decide - Reads the conditions.
 * @param layout - Gains what shows, a field after its parent.
 * @param collect - `collectFirstLayout`, for a row or a recursive region below.
 */
export function collectAddress(
  state: State,
  arrival: Arrival,
  local: number,
  decide: ReadDecision,
  layout: Layout,
  collect: (root: number, occupant: number | undefined) => void,
): void {
  const map = state.instanceMap[arrival.root];
  const id = map[local];
  if (!isField(state.kind[id])) return;
  const former = (at: number) => findFormer(state, arrival, at);
  if (state.instanceMap[id] !== map) return collect(id, former(local));
  const plan = state.selectionAt[id];
  if (plan && plan.twins[0] !== local) return;
  const stood = hadField(state, arrival, local);
  if (plan) showSelection(state, arrival, plan, stood, decide, layout);
  const twins = plan?.twins ?? [local];
  for (const twin of twins)
    layout.set(
      map[twin],
      stood
        ? wasShown(state, arrival, twin)
        : isOffered(state, map[twin], decide, layout),
    );
  for (const twin of twins) {
    const kind = state.kind[map[twin]];
    if (kind === ARRAY) {
      const rows = state.items[former(twin) ?? -1];
      state.items[map[twin]]!.forEach((row, index) =>
        collect(row, rows?.[index]),
      );
    }
    if (kind === OBJECT)
      for (const child of state.template[arrival.root].children[twin])
        collectAddress(state, arrival, child, decide, layout, collect);
  }
}
