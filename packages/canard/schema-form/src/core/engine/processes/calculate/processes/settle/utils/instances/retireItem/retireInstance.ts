import { ARRAY, SELECTION } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { InstanceMap } from '../../../../../structures/state/types/occurrenceTable';
import type { State } from '../../../../../structures/state/types/state';
import { readRegion } from '../../../../../structures/state/utils/address/readRegion';
import { journalWrite } from '../../journal/journalWrite';
import { recordFlip } from '../../lifetimes/recordFlip';
import { toggleReader } from '../../readers/toggleReader';
import { readExternalTargets } from '../readExternalTargets';
import { retireItem } from '../retireItem';

/** End what one instance owns: a row with its root, a recursive region from the first field below its property. */
export function retireInstance(state: State, map: InstanceMap, first: 0 | 1): void {
  const template = state.contentTemplate[map[0]];
  if (map.forwardedAnswers)
    for (const [local, supplier] of map.forwardedAnswers)
      toggleReader(state, supplier, map[local], false);
  if (template.count > first) state.retiredInstances.push([template, map[first]]);
  for (
    let templateOccurrence: number = first;
    templateOccurrence < template.count;
    templateOccurrence++
  ) {
    const id = map[templateOccurrence];
    if (template.propertyRegions) {
      const region = readRegion(state, id);
      if (region) retireInstance(state, region, 1);
    }
    if (state.kind[id] === ARRAY) {
      for (const sub of state.items[id]!) retireItem(state, sub);
      state.work.overlongLists.delete(id);
    }
    if (state.live[id]) recordFlip(state, id, false);
    journalWrite(state, 'solved', id);
    state.solved[id] = undefined;
    state.work.endedOccurrences.add(id);
    // Unlike the lists of this settlement, this one is read by the next input, whose rows can have the number.
    state.pendingRules.delete(id);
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
