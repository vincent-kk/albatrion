import { isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import type { State } from '../../../../../structures/state/types/state';
import { isReservedName } from '../../../../../structures/state/utils/readings/isReservedName';
import { findLiveTwin } from '../../../../../structures/state/utils/selections/findLiveTwin';
import { keepOwnKeys } from '../../../utils/install/keepOwnKeys';
import { setObjectSource } from '../../../utils/install/setObjectSource';
import { storeHidden } from '../../../utils/install/storeHidden';
import { divideLoaded } from './divideLoaded';

/**
 * Divide the objects written where none was as a load divides them: a hidden field takes its value as its original when
 * a declaration that applies offers its name, and the object keeps the other names. An object that leaves in the same
 * step is divided by the declarations it was written under. The records hold no name of a live field, which has taken
 * its value already.
 * @param state - The state after a layout step; empties `received`, journals the records and the originals.
 */
export function divideReceived(state: State): void {
  const { received, loaded } = state.work;
  if (received.size === 0) return;
  const waiting = loaded.length;
  for (const [id, offered] of received) {
    const isOffered =
      findLiveTwin(state, id) >= 0
        ? isReservedName
        : (_: State, child: number) => offered.has(child);
    const record = state.stored[state.slot[id]];
    if (!isPlainObject(record)) continue;
    const own = keepOwnKeys(state, id, record, isOffered);
    setObjectSource(state, id, own, true);
    const declared = state.template[id].childByKey[state.local[id]]!;
    for (const name of Object.keys(record))
      if (!hasOwnProperty(own, name))
        storeHidden(
          state,
          state.instanceMap[id][declared.get(name)![0]],
          record[name],
        );
  }
  received.clear();
  divideLoaded(state, state, loaded.splice(waiting));
}
