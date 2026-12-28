import { expect, it } from 'vitest';

import type { State } from '../../../../structures/state/types/state';
import { collectChanged } from '../utils/collectChanged';

it('follows a row selection in first-reach order even when the root has no conditions', () => {
  const selection = { occurrence: -1, initial: { field: 1 } };
  const row = {
    selections: new Map([
      [0, selection],
      [1, selection],
    ]),
  };
  const state = {
    graph: { contractGates: false },
    readingCandidates: new Set([1, 0, 2]),
    template: [{}, row, row],
    local: [0, 0, 1],
    selectionAt: [undefined, selection, selection],
    instanceMap: [[], [1, 2], [1, 2]],
    live: [true, false, true],
    solved: [],
    lastNotify: [],
    sourceTouched: [],
  } as unknown as State;
  expect([...collectChanged(state)]).toEqual([2, 0]);
});
