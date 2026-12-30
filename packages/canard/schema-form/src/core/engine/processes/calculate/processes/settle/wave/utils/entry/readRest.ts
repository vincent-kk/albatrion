import { isPlainObject } from '@winglet/common-utils/filter';

import { OBJECT } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { findLayoutTwin } from '../../../../../structures/state/utils/selections/findLayoutTwin';
import { keepOwnKeys } from '../../../utils/install/keepOwnKeys';
import { takesProposal } from '../../../utils/install/takesProposal';

/**
 * Read what a rule gave to an address beside the names that were a field's as the wave started. A field of another kind that appears
 * there shows only that.
 * @param state - The state after a layout step.
 * @param id - The field that appears, which is no object.
 * @param value - What the rule gave.
 * @returns The rest of an object; any other value, or one at an address without names, as it is.
 */
export function readRest(state: State, id: number, value: unknown): unknown {
  if (!isPlainObject(value)) return value;
  const object = findLayoutTwin(state, id, OBJECT);
  return object < 0 ? value : keepOwnKeys(state, object, value, takesProposal);
}
