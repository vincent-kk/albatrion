import { isPlainObject } from '@winglet/common-utils/filter';
import { getOwnProperty } from '@winglet/common-utils/object';

import {
  OBJECT,
  VIRTUAL,
} from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { isShownName } from './isShownName';
import { keepOwnKeys } from './keepOwnKeys';
import { setObjectSource } from './setObjectSource';
import { storeHidden } from './storeHidden';

/**
 * Store an object that arrives where nothing was: its record at its address and its portions at the hidden fields below,
 * which keep nothing there. Until the conditions of the step are decided the hidden names read as keys of the object;
 * then the record is divided as a loaded one is (`divideLoaded`).
 * @param state - The state; journals the sources, and may create the rows of a list below.
 * @param id - The occurrence that declares the names of the object. Its live fields take their portions from the caller.
 * @param value - The object.
 * @param belongsToField - Tells whether a name is no key of the object, even now.
 */
export function receiveObject(
  state: State,
  id: number,
  value: Readonly<Record<string, unknown>>,
  belongsToField: (state: State, child: number) => boolean = isShownName,
): void {
  const map = state.contentMap[id];
  const hidden = [
    ...state.contentTemplate[id].childByKey[state.contentLocal[id]]!,
  ].flatMap(([name, [local]]) =>
    state.kind[map[local]] === VIRTUAL || belongsToField(state, map[local])
      ? []
      : [[map[local], getOwnProperty(value, name)] as const],
  );
  for (const [child, portion] of hidden) storeHidden(state, child, portion);
  setObjectSource(state, id, keepOwnKeys(state, id, value, belongsToField));
  state.work.loadedContainers.add(id);
  for (const [child, portion] of hidden)
    if (isPlainObject(portion)) receiveBelow(state, child, portion);
}
/** Let the object layouts of a hidden address read as the object above does. */
function receiveBelow(
  state: State,
  id: number,
  value: Readonly<Record<string, unknown>>,
): void {
  const map = state.instanceMap[id];
  for (const local of state.selectionAt[id]?.twins ?? [state.local[id]])
    if (state.kind[map[local]] === OBJECT)
      receiveObject(state, map[local], value);
}
