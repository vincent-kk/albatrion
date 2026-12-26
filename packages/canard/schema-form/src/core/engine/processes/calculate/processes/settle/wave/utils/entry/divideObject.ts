import { isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import type { ReadDecision } from '../../../../../structures/state/types/readDecision';
import type { State } from '../../../../../structures/state/types/state';
import { isReservedName } from '../../../../../structures/state/utils/readings/isReservedName';
import { keepOwnKeys } from '../../../utils/install/keepOwnKeys';
import { setObjectSource } from '../../../utils/install/setObjectSource';
import { storeHidden } from '../../../utils/install/storeHidden';

/**
 * Divide an object written where none was as a load divides it: a hidden field takes its value as its original when a
 * declaration that applies offers its name, and the object keeps the other names. The record holds no name of a live
 * field, which has taken its value already.
 * @param state - The state; journals the record and the originals, and lists in `loaded` what is still to be divided.
 * @param id - The occurrence that declares the names of the object.
 * @param read - Reads the conditions when they are not the ones in effect.
 */
export function divideObject(
  state: State,
  id: number,
  read?: ReadDecision,
): void {
  const record = state.stored[state.slot[id]];
  if (!isPlainObject(record)) return;
  const own = keepOwnKeys(state, id, record, (form, child) =>
    isReservedName(form, child, read),
  );
  setObjectSource(state, id, own);
  const declared = state.template[id].childByKey[state.local[id]]!;
  for (const name of Object.keys(record))
    if (!hasOwnProperty(own, name))
      storeHidden(
        state,
        state.instanceMap[id][declared.get(name)![0]],
        record[name],
      );
}
