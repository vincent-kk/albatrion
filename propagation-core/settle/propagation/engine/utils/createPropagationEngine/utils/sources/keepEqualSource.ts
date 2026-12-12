import { isDeepSame } from '../../../../../utils/values/isDeepSame';

/**
 * Keep a source's previous object when the new one is equal in content (the identity promise of contract `Reading`: a
 * reading member is a new object exactly when it differs): two arrays compare entry by entry, deeply only where an entry is not the
 * same object; any other pair compares deeply.
 * @param before - The source of the last published reading, or undefined.
 * @param stored - The source read now.
 * @returns `before` when equal in content, else `stored`.
 */
export function keepEqualSource(before: unknown, stored: unknown): unknown {
  if (before === stored || !Array.isArray(before) || !Array.isArray(stored)) return before !== stored && isDeepSame(before, stored) ? before : stored;
  if (before.length !== stored.length) return stored;
  for (let i = 0; i < stored.length; i++) if (!Object.is(before[i], stored[i]) && !isDeepSame(before[i], stored[i])) return stored;
  return before;
}
