import type { Needs } from './types/needs';

/** Join what two declarations need, for the case that both apply. */
export const joinNeeds = (left: Needs, right: Needs): Needs => ({
  fixed: new Map([...left.fixed, ...right.fixed]),
  joined: [...left.joined, ...right.joined],
});
