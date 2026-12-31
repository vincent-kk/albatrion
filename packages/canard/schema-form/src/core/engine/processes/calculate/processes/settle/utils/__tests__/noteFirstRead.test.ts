import { expect, it } from 'vitest';

import type { State } from '../../../../structures/state/types/state';
import { OccurrenceList } from '../lists/OccurrenceList';
import { noteFirstRead } from '../outputs/requireOutputs/noteFirstRead';

/** A new row builds them in this order, and a container is built from what lies below it. */
it('lists a container again behind what was listed below it since', () => {
  const newlyReadContainers = new OccurrenceList();
  const state = { work: { newlyReadContainers } } as unknown as State;
  const [container, child] = [1, 2];
  for (const id of [container, child, container]) noteFirstRead(state, id);
  expect([...newlyReadContainers]).toEqual([child, container]);
});
