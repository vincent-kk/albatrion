import type { ReadDecision } from '../../../../../../structures/state/types/readDecision';
import type { State } from '../../../../../../structures/state/types/state';
import { collectAddress } from './collectFirstLayout/collectAddress';
import { readAround } from './collectFirstLayout/readAround';
import { readWithin } from './collectFirstLayout/readWithin';
import { hasSameLayout } from './hasSameLayout';
import type { Layout } from './listFirstLayout';

/**
 * List what an input shows below a row or an object before any condition is decided again. An address that had a field
 * keeps the declarations selected there. Any other address the input supplies a value to, or a moved row brings a field
 * to, meets the declarations its parent offers without a condition.
 * @param state - The state after the input was installed; read only.
 * @param root - A row, a recursive region opened in one, or a live object that arrived where nothing was.
 * @param occupant - What stood at the address of the root before the input, undefined where nothing did. A row that
 *   starts over in its place and an arriving object stood there themselves.
 * @param layout - Gains what shows; nothing when the row shows the same already.
 * @param decide - Reads the conditions around the root.
 */
export function collectFirstLayout(
  state: State,
  root: number,
  occupant: number | undefined,
  layout: Layout,
  decide: ReadDecision = readAround(state),
): void {
  const template = state.template[root];
  // No declaration offers the position, so what stands there stays a value of its list.
  if (template.isUndeclared) return;
  if (
    occupant !== undefined &&
    occupant !== root &&
    state.template[occupant] === template &&
    hasSameLayout(state, root, occupant)
  )
    return;
  const arrival = { root, occupant };
  const decideHere = readWithin(state, arrival, decide);
  collectAddress(
    state,
    arrival,
    state.selectionAt[root]?.twins[0] ?? state.local[root],
    decideHere,
    layout,
    (id, former) => collectFirstLayout(state, id, former, layout, decideHere),
  );
}
