import {
  ARRAY,
  OBJECT,
} from '../../../../../../../structures/graph/constants/occurrenceKinds';
import { isField } from '../../../../../../../structures/graph/utils/isField';
import type { ReadDecision } from '../../../../../../../structures/state/types/readDecision';
import type { State } from '../../../../../../../structures/state/types/state';
import { readRegion } from '../../../../../../../structures/state/utils/address/readRegion';
import type { Layout } from '../listFirstLayout';
import type { Arrival } from '../types/arrival';
import { hadField } from './hadField';
import { isOffered } from './isOffered';
import { readWithin } from './readWithin';
import { showSelection } from './showSelection';
import { wasShown } from './wasShown';

/**
 * List what shows at an address of what the input brought, and below it.
 * @param state - The state; read only.
 * @param arrival - What the input brought.
 * @param local - A coordinate at the address. Only the first one of the address is followed.
 * @param decide - Reads the conditions.
 * @param layout - Gains what shows, a field after its parent.
 * @param collectRow - `collectFirstLayout`, for the rows below.
 */
export function collectAddress(
  state: State,
  arrival: Arrival,
  local: number,
  decide: ReadDecision,
  layout: Layout,
  collectRow: (
    state: State,
    root: number,
    occupant: number | undefined,
    layout: Layout,
    decide: ReadDecision,
  ) => void,
): void {
  const { map, former } = arrival;
  const id = map[local];
  if (!isField(state.kind[id])) return;
  const plan = state.selectionAt[id];
  if (plan && plan.twins[0] !== local) return;
  const stood = hadField(state, arrival, local);
  const facts =
    plan && showSelection(state, arrival, plan, stood, decide, layout);
  const twins = plan?.twins ?? [local];
  for (const twin of twins)
    layout.set(
      map[twin],
      stood
        ? facts?.byValue
          ? twin === facts.field
          : wasShown(state, arrival, twin)
        : isOffered(state, map[twin], decide, layout),
    );
  for (const twin of twins) {
    const field = map[twin];
    const before = former?.[twin];
    if (state.kind[field] === ARRAY) {
      const rows = before === undefined ? undefined : state.items[before];
      state.items[field]!.forEach((row, index) =>
        collectRow(state, row, rows?.[index], layout, decide),
      );
    }
    if (state.kind[field] !== OBJECT) continue;
    const region = readRegion(state, field);
    const inner: Arrival = region
      ? {
          map: region,
          former: before === undefined ? undefined : readRegion(state, before),
        }
      : arrival;
    const decideInner = region ? readWithin(state, inner, decide) : decide;
    for (const child of state.contentTemplate[field].children[
      state.contentLocal[field]
    ])
      collectAddress(state, inner, child, decideInner, layout, collectRow);
  }
}
