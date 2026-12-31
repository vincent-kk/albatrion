import { LEAF } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../structures/state/types/state';
import { closesFields } from '../../../../../../structures/state/utils/readings/closesFields';
import { editWhole } from '../../../../utils/install/editWhole';
import { installAt } from '../../../../utils/install/installAt';
import { isKept } from '../../../../utils/install/isKept';
import { keepKeyOrder } from '../../../../utils/install/keepKeyOrder';
import { CONNECTED } from '../../../constants/connection';
import type {
  Installation,
  NodeEdit,
  ProposedNode,
} from '../../../types/proposal';
import { installFormula } from '../installFormula';
import { protectValue } from '../protectValue';
import { awaitsFields } from './installField/awaitsFields';
import { omitsOriginal } from './installField/omitsOriginal';
import { noteTouches } from './noteTouches';

/**
 * Install the whole value a wave proposes for a field, combined with what is protected at and below it. A value for a
 * hidden field waits for the layout step.
 * @param state - The state in the reaction phase; journals the sources.
 * @param node - The node of the field.
 * @param edit - Its whole value.
 * @param installation - The fresh objects of the proposal; gains the writes that changed something.
 * @param isInMade - Whether the wave made the object around the field.
 */
export function installField(
  state: State,
  node: ProposedNode,
  edit: Extract<NodeEdit, { form: 'whole' }>,
  { touches, fresh }: Installation,
  isInMade: boolean,
): void {
  const { id } = node;
  if (edit.isOwnResult) return installFormula(state, id, edit.value);
  // Where something is cut an equal value has another origin, so its portions are handed out all the same.
  // An edit inside a value that shows whole is that value's own: the hidden layouts of its address keep what they have.
  const isInside =
    edit.isEdited && (state.kind[id] === LEAF || closesFields(state, id));
  const cuts = state.work.cutContainers.size;
  const value = protectValue(state, id, edit.value, {
    fresh,
    connection: CONNECTED,
    isEdited: isInside,
  });
  const isConnected = !isInMade && state.work.cutContainers.size === cuts;
  if (
    isConnected &&
    state.live[id] &&
    isKept(state, id, value) &&
    !awaitsFields(state, id, value) &&
    !omitsOriginal(state, id, value)
  )
    return;
  if (isInMade || state.live[id])
    noteTouches(state, node, value, touches, isInMade);
  if (isInside) return editWhole(state, id, value);
  installAt(state, id, keepKeyOrder(state, id, value), 'rule');
}
