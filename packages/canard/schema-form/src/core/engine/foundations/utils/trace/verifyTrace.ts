/**
 * Decide whether a kept result may be used again: its computation's recorded reads are still the
 * same objects or primitives, position by position (`Object.is`, so NaN agrees with NaN and +0
 * differs from -0). Every reuse of a result kept by recorded reads is decided here.
 * @param held - Ordered reads recorded when the kept result was produced; absent when nothing is kept
 * @param now - The same reads taken now, in the same order
 * @returns True only when both lists exist, have the same length and agree at every position
 */
export const verifyTrace = (
  held: readonly unknown[] | undefined,
  now: readonly unknown[] | undefined,
): boolean => {
  if (!held || !now || held.length !== now.length) return false;
  for (let index = 0; index < held.length; index++)
    if (!Object.is(now[index], held[index])) return false;
  return true;
};
