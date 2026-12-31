import type { Needs } from './types/needs';

/** Join what two declarations need, for the case that both apply. */
export const joinNeeds = (left: Needs, right: Needs): Needs => ({
  fixedAnswers: new Map([...left.fixedAnswers, ...right.fixedAnswers]),
  joinedNeeds: [...left.joinedNeeds, ...right.joinedNeeds],
});
