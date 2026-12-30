import { isPlainObject } from '@winglet/common-utils/filter';
import { getOwnProperty } from '@winglet/common-utils/object';

import {
  ARRAY,
  OBJECT,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import type { Writer } from '../../../../../structures/state/types/writer';
import { expandPropertyRegion } from '../../instances/expandPropertyRegion';
import { clearContents } from '../clearContents';
import { holdOwnPlace } from '../holdOwnPlace';
import { parkValue } from '../parkValue';
import { takesProposal } from '../takesProposal';
import { installRows } from './installRows';

/**
 * Hand the portions of a value to the other object and array layouts of its address. The rows of an array layout keep
 * theirs. The fields of an object layout are hidden, so they keep their originals and take a portion only if the same
 * input shows them; a value that is no object clears them, that of a rule only after the step (`settleCuts`). A rule
 * wrote to the form it saw: a name and a row that only declarations without effect offer there belong to the value, also
 * when the same wave turns the address to their type.
 * @param state - The state and operation journal; the source of the address itself stays for the live layout to replace.
 * @param id - The live occurrence receiving the value.
 * @param value - The supplied value.
 * @param writer - Who installs it.
 */
export function installAlternateLayouts(
  state: State,
  id: number,
  value: unknown,
  writer: Writer,
): void {
  installRows(state, id, value);
  const isRule = writer === 'rule';
  const map = state.instanceMap[id];
  for (const local of state.selectionAt[id]!.twins) {
    const twin = map[local];
    if (twin === id) continue;
    if (isRule && state.kind[twin] === ARRAY)
      for (const row of state.items[twin]!) holdOwnPlace(state, row);
    if (state.kind[twin] !== OBJECT) continue;
    if (!isPlainObject(value)) {
      if (!isRule) clearContents(state, twin);
      continue;
    }
    // A recursive property that has not opened has no field yet that could keep its portion.
    expandPropertyRegion(state, twin);
    const layout = state.contentTemplate[twin];
    const below = state.contentMap[twin];
    for (const child of layout.children[state.contentLocal[twin]])
      if (!isRule || takesProposal(state, below[child]))
        parkValue(
          state,
          below[child],
          getOwnProperty(value, layout.key[child]),
          writer,
        );
  }
}
