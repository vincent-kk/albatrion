import type { Random } from '@/schema-form/core/engine/__tests__/fixtures/createRandom';

/**
 * Pick calls to stop an input at. The function is drawn first and one of its calls next, so a function called once is
 * stopped as often as one called a hundred times.
 * @param calls - The names of the functions an input calls, in order.
 * @param random - The source of the draws.
 * @param count - How many calls to pick.
 * @returns The places of the picked calls; none for an input that calls nothing.
 */
export function pickStops(
  calls: readonly string[],
  random: Random,
  count: number,
): number[] {
  const names = [...new Set(calls)];
  if (!names.length) return [];
  return Array.from({ length: count }, () => {
    const name = random.pick(names);
    return random.pick(
      calls.flatMap((call, place) => (call === name ? [place] : [])),
    );
  });
}
