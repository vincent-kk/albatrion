import { ARRAY, LEAF, OBJECT } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { Form } from '../../../../../structures/state/types/form';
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
export function installLayout(form: Form, id: number, value: unknown, whole: boolean): void {
  const current = form.kind[id];
  if (current !== LEAF && form.injections?.installingLayout && deferCalculatedPortion(form, id, value)) return;
  const graph = form.template[id];
  const local = form.local[id];
  const hasSelection = form.selectionAt[id] !== undefined;
  if (value !== undefined) form.supplied.add(form.slot[id]);
  if (hasSelection) installAlternateLayouts(form, id, value);
  if (current === LEAF)
    return installLeaf(form, id, value, whole && graph.formula[local] !== null && (!hasSelection || hasActiveFormula(form, id)));
  const kind = graph.sourceRoutes?.get(local)?.isMixed ? readInstallKind(graph, local, value) : current;
  if (current !== kind) {
    if (current === OBJECT) installObjectValue(form, id, undefined, whole, false);
    else retireUnionItems(form, id);
    setWorkingContainerRoute(form, id, kind);
  }
  const expanded = form.graph.hasRecursiveLayout === true && expandPropertyRegion(form, id, value);
  if (kind === ARRAY) return installArray(form, id, value, whole);
  installObjectValue(form, id, value, whole, expanded);
}
