import type { DirectoryChange, DirectoryCollision, DirectoryEntry } from './DirectorySlot';
import { findDirectoryKeyPosition } from './findDirectoryKeyPosition';

/**
 * Replace an exact key in a collision list without mutating that list.
 * @param collision - Existing list for the write's hash
 * @param change - Current editor write and its key-count delta
 * @returns A sorted collision list, one remaining plain entry, or the unchanged list
 */
export function writeDirectoryCollision<Value>(
  collision: DirectoryCollision<Value>, change: DirectoryChange<Value>,
): DirectoryCollision<Value> | DirectoryEntry<Value> {
  const { key, value, hash } = change;
  const position = findDirectoryKeyPosition(collision.entries, key);
  const prior = collision.entries[position];
  const present = prior?.key === key;
  if ((present && Object.is(prior.value, value)) || (!present && value === undefined)) return collision;
  const entries = [...collision.entries];
  if (value === undefined) entries.splice(position, 1);
  else entries.splice(position, Number(present), { hash, key, value });
  change.sizeDelta = entries.length - collision.entries.length;
  return entries.length === 1 ? entries[0] : { hash, entries };
}
