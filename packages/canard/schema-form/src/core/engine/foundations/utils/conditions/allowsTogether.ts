import type { Needs } from './types/needs';
import { agrees } from './allowsTogether/agrees';

/**
 * Tell whether two declarations can apply together: one way of each joined condition of either agrees with the other one.
 * @param known - What the one needs.
 * @param asked - What the other one needs.
 */
export const allowsTogether = (known: Needs, asked: Needs): boolean =>
  agrees(known, asked) && agrees(asked, known);
