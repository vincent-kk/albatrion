import { isCanonicalArrayIndex } from '@/schema-form/core/engine/foundations/utils/paths/isCanonicalArrayIndex';

import {
  ARRAY,
  OBJECT,
} from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../structures/state/types/state';
import type { ProposalNode } from '../../../types/proposal';
import { readInjectionStep } from '../../request/followInjectionPath/readInjectionStep';

/**
 * Let a node hold the container a write needs on its way where none can take the name. A decimal name asks for a list,
 * unless an object field is declared without such a row; the list has no position yet. Any other name asks for an object.
 * It is a whole value where it replaces a list that stands, where the field shows no such container and where the fields
 * below are not laid out yet: no hidden field keeps an original there.
 * @param state - The form as the wave found it.
 * @param node - The field; becomes made or whole.
 * @param name - The name the write goes on with, which is a key if a list stands.
 * @param isReplaced - Whether a list stands there.
 */
export function makeContainer(
  state: State,
  node: ProposalNode,
  name: string,
  isReplaced: boolean,
): void {
  const { id } = node;
  const graph = state.template[id];
  const local = state.local[id];
  const kind = state.kind[id];
  const isMixed = graph.sourceRoutes?.get(local)?.isMixed === true;
  const isList =
    isCanonicalArrayIndex(name) &&
    (kind !== OBJECT || hasRow(graph, local, name));
  const isDivided =
    !isReplaced &&
    (isMixed || kind === (isList ? ARRAY : OBJECT)) &&
    !graph.propertyRegions?.has(local);
  const container = isList ? [] : {};
  node.edit = isDivided
    ? { form: 'made', container }
    : { form: 'whole', value: container };
  // What the wave wrote into a list that stood ends with it.
  node.edits.clear();
}
/** Tell whether a field that takes an object gives a decimal name to a row and not to a declared key. */
function hasRow(
  graph: State['template'][number],
  local: number,
  name: string,
): boolean {
  return (
    !readInjectionStep([graph, local], OBJECT, name) &&
    readInjectionStep([graph, local], ARRAY, name) !== undefined
  );
}
