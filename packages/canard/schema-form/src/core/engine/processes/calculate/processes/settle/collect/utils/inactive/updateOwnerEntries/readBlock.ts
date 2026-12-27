import { EMPTY_ARRAY } from '@winglet/common-utils/constant';
import { ARRAY } from '../../../../../../structures/graph/constants/occurrenceKinds';
import { freezeValueCopy } from '../../../../../../structures/state/utils/values/freezeValueCopy';
import { isSameOutput } from '../../../../../../structures/state/utils/values/isSameOutput';
import { findLiveTwin } from '../../../../../../structures/state/utils/selections/findLiveTwin';
import { readKeptValue } from '../../../../../../structures/state/utils/readings/readKeptValue';
import { formatPath } from '../../../../../../structures/state/utils/address/formatPath';
import { readRef } from '../../../../utils/lifetimes/readRef';
import { readSegments } from '../../../../utils/lifetimes/readSegments';
import type { InactiveEntry } from '../../../../../../structures/contract/types/calculator';
import type { EngineState } from '../../../../../../structures/state/types/engineState';
import type { State } from '../../../../../../structures/state/types/state';

/** Read a live child's list or one outer inactive entry for its whole kept value. */
export function readBlock(engineState: EngineState, state: State, owner: number, child: number): readonly InactiveEntry[] {
  const inactive = engineState.inactive!;
  if (state.kind[owner] === ARRAY && (state.pos[child] >= state.members[owner] || state.items[owner]?.[state.pos[child]] !== child)) return EMPTY_ARRAY;
  const live = findLiveTwin(state, child);
  if (live >= 0) return inactive.owners.get(readRef(engineState, state, live))?.entries ?? EMPTY_ARRAY;
  // A value an array holds shows in its output; only the source of a hidden field is kept out of sight.
  if (state.ownRows[state.slot[child]] !== undefined) return EMPTY_ARRAY;
  const value = readKeptValue(state, child);
  if (value === undefined) return EMPTY_ARRAY;
  const path = formatPath(readSegments(engineState, state, child));
  const held = inactive.entriesByPath.get(path);
  return [held && isSameOutput(held.value, value) ? held : Object.freeze({ path, value: freezeValueCopy(value) })];
}
