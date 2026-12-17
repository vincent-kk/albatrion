import { isSameDeliveryValue } from '../../readings/isSameDeliveryValue';

/**
 * Compare a node's watched values with the ones it last delivered.
 * @param watched - Values read now, in watch order
 * @param previous - Values of the last delivery; empty before the first
 * @returns Whether the count or any value differs for a listener
 */
export const hasWatchValueChanged = (
  watched: readonly unknown[],
  previous: readonly unknown[],
): boolean => {
  if (watched.length !== previous.length) return true;
  for (let index = 0; index < watched.length; index++)
    if (!isSameDeliveryValue(watched[index], previous[index])) return true;
  return false;
};
