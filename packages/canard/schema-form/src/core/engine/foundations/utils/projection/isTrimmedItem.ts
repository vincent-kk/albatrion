import { isEmptyOutput } from './isEmptyOutput';

/**
 * Tell whether an array that trims its end leaves an item out there: one that is null, undefined or an empty output. The check
 * is shallow and ignores item schemas, so a nullable item's null is trimmed while `{ name: '' }`, Date and File stay.
 * @param item - An item of an output.
 */
export const isTrimmedItem = (item: unknown): boolean =>
  item == null || isEmptyOutput(item);
