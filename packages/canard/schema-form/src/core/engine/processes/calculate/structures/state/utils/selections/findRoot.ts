import type { FormReading } from '../../types/formReading';
import { findLiveTwin } from './findLiveTwin';

/** The first place of the form itself. */
const ROOT = 0;

/**
 * Find the place that stands for the form itself: the one that shows, where the form can be of several kinds.
 * @param state - The form.
 * @returns The place; the first one while none shows.
 */
export const findRoot = (state: FormReading): number =>
  Math.max(findLiveTwin(state, ROOT), ROOT);
