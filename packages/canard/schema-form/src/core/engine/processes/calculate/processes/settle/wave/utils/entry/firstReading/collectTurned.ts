import type { State } from '../../../../../../structures/state/types/state';
import { chooseByValue } from '../../../../../../structures/state/utils/selections/chooseByValue';
import { findLiveTwin } from '../../../../../../structures/state/utils/selections/findLiveTwin';
import { readSelection } from '../../../../../../structures/state/utils/selections/readSelection';
import { readWrittenSource } from '../../../../../../structures/state/utils/selections/readWrittenSource';
import { collectFirstLayout } from './collectFirstLayout';
import { collectAddress } from './collectFirstLayout/collectAddress';
import { readAround } from './collectFirstLayout/readAround';
import { readWithin } from './collectFirstLayout/readWithin';
import type { Layout } from './listFirstLayout';

/**
 * List what shows at an address that keeps its declarations while the value of the input chooses another of its fields.
 * @param state - The state after the input was installed; read only.
 * @param id - An occurrence at an address whose value changed.
 * @param layout - What the rows and objects that arrived show already; gains the address and what lies below it.
 */
export function collectTurned(state: State, id: number, layout: Layout): void {
  const plan = state.selectionAt[id]!;
  const map = state.instanceMap[id];
  const facts = readSelection(state, id);
  if (!facts?.byValue || layout.has(map[plan.occurrence])) return;
  // The selection itself is written as well, and it has no value.
  const slot = state.slot[map[plan.twins[0]]];
  if (findLiveTwin(state, slot) < 0) return;
  if (chooseByValue(facts, readWrittenSource(state, slot)) === facts) return;
  const arrival = { map, former: map };
  collectAddress(
    state,
    arrival,
    plan.twins[0],
    readWithin(state, arrival, readAround(state)),
    layout,
    collectFirstLayout,
  );
}
