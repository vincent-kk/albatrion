import { readOnce } from './readOnce';
import type { Decision } from './types/rowReader';

/**
 * Join decisions of which one list has to hold whole, as a joined condition asks them of a row that is there.
 * @param lists - Whether each condition of each list stands as the list needs it.
 * @returns The joined decision, told once for one selection; undefined where a list waits for one that asks the row and no list holds.
 */
export const joinDecisions = (
  lists: readonly (readonly Decision[])[],
): Decision =>
  readOnce((facts) => {
    const answers = lists.map((list) => list.map((holds) => holds(facts)));
    if (answers.some((list) => list.every((holds) => holds === true)))
      return true;
    return answers.every((list) => list.includes(false)) ? false : undefined;
  });
