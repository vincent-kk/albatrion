import { ARRAY, LEAF, OBJECT } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { setWorkingContainerRoute } from '../../cells/setWorkingContainerRoute';
import { deferCalculatedPortion } from '../../instances/deferCalculatedPortion';
import { expandPropertyRegion } from '../../instances/expandPropertyRegion';
import { retireUnionItems } from '../../instances/retireUnionItems';
import { hasActiveFormula } from '../../../../../structures/state/utils/selections/hasActiveFormula';
import { readInstallKind } from '../../../../../structures/state/utils/readings/readInstallKind';
import { installAlternateLayouts } from './installAlternateLayouts';
import { installArray } from './installArray';
import { installLeaf } from './installLeaf';
import { installObjectValue } from './installObjectValue';


/** Install a source through its selected, mixed or recursive layout. */
export function installLayout(state: State, id: number, value: unknown, whole: boolean): void {
  const current = state.kind[id];
  if (current !== LEAF && state.injections?.installingLayout && deferCalculatedPortion(state, id, value)) return;
  const graph = state.template[id];
  const local = state.local[id];
  const hasSelection = state.selectionAt[id] !== undefined;
  if (value !== undefined) state.supplied.add(state.slot[id]);
  if (hasSelection) installAlternateLayouts(state, id, value);
  if (current === LEAF)
    return installLeaf(state, id, value, whole && graph.formula[local] !== null && (!hasSelection || hasActiveFormula(state, id)));
  const kind = graph.sourceRoutes?.get(local)?.isMixed ? readInstallKind(graph, local, value) : current;
  if (current !== kind) {
    if (current === OBJECT) installObjectValue(state, id, undefined, whole, false);
    else retireUnionItems(state, id);
    setWorkingContainerRoute(state, id, kind);
  }
  const expanded = state.graph.hasRecursiveLayout === true && expandPropertyRegion(state, id, value);
  if (kind === ARRAY) return installArray(state, id, value, whole);
  installObjectValue(state, id, value, whole, expanded);
}
