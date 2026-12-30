import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import { K_NULL } from '../../../../structures/contract/utils/kinds/kindBits';
import {
  ARRAY,
  OBJECT,
} from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { findLayoutTwin } from '../../../../structures/state/utils/selections/findLayoutTwin';
import { readSelection } from '../../../../structures/state/utils/selections/readSelection';
import { isDeepSame } from '../../../../structures/state/utils/values/isDeepSame';
import { markChanged } from '../cells/markChanged';
import { keepOwnKeys } from './keepOwnKeys';
import { keepOwnRows } from './keepOwnRows';
import { setObjectSource } from './setObjectSource';

/**
 * Leave the object or list at an address only what it has itself, when a field of another kind starts or stops showing it. What its
 * fields hold stays with them for its return. A container the input just brought is left to `divideLoaded`, except a list whose
 * declaration shares no type with the field, which still has its rows then.
 * @param state - The state in the layout step, before the fields that appear take their values; journals the source.
 * @param id - An occurrence at the address: the one that shows now, or one that just left.
 */
export function divideHidden(state: State, id: number): void {
  const slot = state.slot[id];
  const source = state.stored[slot];
  const kind = isArray(source) ? ARRAY : isPlainObject(source) ? OBJECT : -1;
  if (kind < 0 || kind === state.kind[id]) return;
  const container = findLayoutTwin(state, id, kind);
  if (container < 0) return;
  const facts = readSelection(state, id);
  const sharesType = ((facts?.accept ?? 0) & ~K_NULL) !== 0;
  if (state.work.loaded.has(container) && (kind === OBJECT || sharesType))
    return;
  if (!isPlainObject(source)) keepOwnRows(state, container);
  // Only a record outside `ownRecords` was whole; in a marked one a key can stand beside the value of a hidden field of that name.
  else if (!state.ownRecords.has(source))
    setObjectSource(
      state,
      container,
      keepOwnKeys(
        state,
        container,
        source,
        (_, child) => state.stored[state.slot[child]] !== undefined,
      ),
    );
  // The source is that of the container, which does not show; the field that shows it whole has another value now.
  if (state.live[id] && !isDeepSame(source, state.stored[slot]))
    markChanged(state, id);
}
