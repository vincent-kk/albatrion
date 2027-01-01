import type { State } from '../../../../structures/state/types/state';

/**
 * Note whether the form was given data, which tells how it reads without any (`hasOwnReading`). The conditions read the form through
 * its snapshot, so that one gets the same.
 * @param state - The form; replaces `hasReceivedData` of the state and of its snapshot.
 * @param wasGiven - True for a form that has data, or had some that was taken away.
 */
export const setGiven = (state: State, wasGiven: boolean): void => {
  state.hasReceivedData = state.snapshot.hasReceivedData = wasGiven;
};
