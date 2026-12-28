import {
  ARRAY,
  SELECTION,
} from '../../../../structures/graph/constants/occurrenceKinds';
import { isField } from '../../../../structures/graph/utils/isField';
import type { InstanceMap } from '../../../../structures/state/types/occurrenceTable';
import type { State } from '../../../../structures/state/types/state';
import { readRegion } from '../../../../structures/state/utils/address/readRegion';
import { journalWrite } from '../journal/journalWrite';
import { toggleReader } from '../readers/toggleReader';
import { readExternalTargets } from './readExternalTargets';

/**
 * End an item instance and the instances nested in it: each occurrence becomes not live and not solved, and its
 * external-reader registrations are removed. It leaves with its sources. The range is freed at the
 * operation's commit. A rule that threw is no longer pending, because the row that takes its number is another one, and
 * what the lists of the settlement still hold of the item leaves no trace (`SettlementWork.ended`).
 *
 * @param state - the mounted form; appends to `retiredNow` and journals each liveness, solved and reader change.
 * @param item - an item root occurrence id; the caller removes it from its array's list.
 */
export function retireItem(state: State, item: number): void {
  retireInstance(state, state.instanceMap[item], 0);
}
/** End what one instance owns: a row with its root, a recursive region from the first field below its property. */
function retireInstance(state: State, map: InstanceMap, first: 0 | 1): void {
  const template = state.contentTemplate[map[0]];
  if (map.forwarded)
    for (const [local, supplier] of map.forwarded)
      toggleReader(state, supplier, map[local], false);
  if (template.count > first) state.retiredNow.push([template, map[first]]);
  for (
    let templateOccurrence: number = first;
    templateOccurrence < template.count;
    templateOccurrence++
  ) {
    const id = map[templateOccurrence];
    const region = readRegion(state, id);
    if (region) retireInstance(state, region, 1);
    if (state.kind[id] === ARRAY) {
      for (const sub of state.items[id]!) retireItem(state, sub);
      state.work.overlong.delete(id);
    }
    journalWrite(state, 'live', id);
    journalWrite(state, 'solved', id);
    if (state.live[id] && isField(state.kind[id])) state.liveCount--;
    state.live[id] = false;
    state.solved[id] = undefined;
    state.work.ended.add(id);
    // Unlike the lists of this settlement, this one is read by the next input, whose rows can have the number.
    state.pending.delete(id);
    if (
      template.formula[templateOccurrence] ||
      template.kind[templateOccurrence] === SELECTION
    )
      for (const readOccurrence of template.reads[templateOccurrence])
        if (readOccurrence >= template.count)
          for (const target of readExternalTargets(state, map, readOccurrence))
            toggleReader(state, target, id, false);
  }
}
