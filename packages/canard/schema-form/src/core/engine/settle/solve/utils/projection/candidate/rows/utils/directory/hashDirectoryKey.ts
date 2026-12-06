/**
 * Hash an exact pointer key with unsigned 32-bit FNV-1a.
 * @param key - UTF-16 string, processed one code unit at a time
 * @returns Unsigned hash including all code units
 */
export function hashDirectoryKey(key: string): number {
  let hash = 2166136261;
  for (let index = 0; index < key.length; index++)
    hash = Math.imul(hash ^ key.charCodeAt(index), 16777619);
  return hash >>> 0;
}
