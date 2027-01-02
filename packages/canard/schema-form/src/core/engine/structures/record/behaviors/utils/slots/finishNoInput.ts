import type { Behavior } from '../../../types/behavior';

/** Report that this row has no completed string input to write. */
export const finishNoInput: Behavior['finishInput'] = () => undefined;
