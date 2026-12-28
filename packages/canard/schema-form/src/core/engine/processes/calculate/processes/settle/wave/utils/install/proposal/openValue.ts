import {
  ARRAY,
  OBJECT,
} from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../structures/state/types/state';
import { isContainer } from '../../../../../../structures/state/utils/values/isContainer';
import type { ProposalNode } from '../../../types/proposal';
import { readInjectionStep } from '../../request/followInjectionPath/readInjectionStep';

/**
 * Let a field hold a whole value for the writes below it. A container of another kind than the field shows is edited as
 * it is. Where nothing stands, an object starts empty for a decimal name that the declaration of an object field does
 * not give to a row; `editWithin` makes any other container.
 * @param state - The form as the wave found it.
 * @param node - The field; becomes whole.
 * @param name - The name the write goes on with.
 * @param source - What stands there, undefined below a value that shows no field.
 */
export function openValue(
  state: State,
  node: ProposalNode,
  name: string,
  source: unknown,
): undefined {
  const { id } = node;
  node.isWhole = true;
  if (isContainer(source)) {
    node.value = source;
    return;
  }
  node.isOpened = true;
  if (state.kind[id] !== OBJECT) return;
  const field = [state.template[id], state.local[id]] as const;
  const step =
    readInjectionStep(field, OBJECT, name) ??
    readInjectionStep(field, ARRAY, name);
  if (typeof step?.[0] !== 'number') node.value = {};
}
