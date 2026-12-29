import type { Slot } from '../../types/slot';

/**
 * Create the empty table of the declarations of one address.
 * @param path - Data host of the address.
 */
export const createSlot = (path: string): Slot => ({
  path,
  entries: new Map(),
  pending: new Map(),
  read: new Map(),
});
