import {
  ARRAY,
  OBJECT,
} from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../structures/state/types/state';
import type { ProposalNode } from '../../../types/proposal';

/**
 * Let a node hold the container a write needs on its way where none stands: a list for a position, which it does not have
 * yet, and an object for a key. It is a whole value where it replaces a list that stands, which the field does not read, and
 * where the field shows no such container.
 * @param state - The form as the wave found it.
 * @param node - The field; becomes made or whole.
 * @param isList - Whether the write goes on with a position.
 * @param isReplaced - Whether a list stands there.
 */
export function makeContainer(
  state: State,
  node: ProposalNode,
  isList: boolean,
  isReplaced: boolean,
): void {
  const { id } = node;
  const graph = state.template[id];
  const local = state.local[id];
  const kind = state.kind[id];
  const isMixed = graph.sourceRoutes?.get(local)?.isMixed === true;
  const isDivided =
    !isReplaced && (isMixed || kind === (isList ? ARRAY : OBJECT));
  const container = isList ? [] : {};
  node.edit = isDivided
    ? { form: 'made', container }
    : { form: 'whole', value: container };
}
