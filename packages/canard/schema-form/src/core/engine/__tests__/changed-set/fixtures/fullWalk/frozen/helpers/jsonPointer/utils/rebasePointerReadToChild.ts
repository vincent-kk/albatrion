// Frozen for judge W from src/helpers/jsonPointer/utils/rebasePointerReadToChild.ts at 544b08ba1.
import { JSONPointer as $ } from '../constants/JSONPointer';
import { isAbsolutePointer } from './isAbsolutePointer';

/**
 * Express a parent's authored read from a direct child without changing its meaning.
 * @param read - The parent's authored pointer or context operator.
 * @returns The same absolute or context read, or the relative read prefixed by a parent step.
 */
export const rebasePointerReadToChild = (read: string): string =>
  read === $.Context || isAbsolutePointer(read)
    ? read
    : $.Parent + $.Separator + read;
