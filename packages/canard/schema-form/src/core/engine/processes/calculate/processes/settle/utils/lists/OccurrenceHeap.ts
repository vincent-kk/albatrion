import { RankedIndexHeap } from '@winglet/common-utils/lib';

import type { State } from '../../../../structures/state/types/state';
import type { WorkHeap } from '../../../../structures/state/types/workList';

/** The occurrences a step of the settlement has to handle, by rank (`WorkHeap`). */
export class OccurrenceHeap extends RankedIndexHeap implements WorkHeap {
  /** Take every entry off and handle each at its turn, the lowest rank first. */
  takeEach(state: State, handle: (state: State, id: number) => void): void {
    const { endedOccurrences } = state.work;
    for (let id = this.pop(); id !== undefined; id = this.pop())
      if (!endedOccurrences.has(id)) handle(state, id);
  }
}
