import { numberInOrder } from './numberInOrder';

/** A level at which the references tell apart what no level before does. */
interface TellingLevel {
  /** Its position in the lists of references. */
  readonly level: number;
  /** The order of each list there among those it was equal to so far. */
  readonly orders: readonly number[];
}

/**
 * List the levels at which some of several lists part that were equal so far. Behind the level where two part, nothing compares them.
 * @param lists - The references followed at each level, for each of several ways of one rank.
 * @param end - The level at which to stop.
 */
export function listTellingLevels(
  lists: readonly (readonly number[])[],
  end: number,
): readonly TellingLevel[] {
  const telling: TellingLevel[] = [];
  let parts: readonly number[] = lists.map(() => 0);
  for (let level = 0; level < end; level++) {
    const steps = lists.map((list, index) => [parts[index], list[level]]);
    const finer = numberInOrder(steps, comparePairs);
    if (Math.max(...finer) === Math.max(...parts)) continue;
    // The parts are numbered in order, so the first one of a part gives the order of the others in it.
    const firsts = new Map<number, number>();
    finer.forEach((number, index) => {
      const first = firsts.get(parts[index]);
      if (first === undefined || number < first) firsts.set(parts[index], number);
    });
    const coarse = parts;
    telling.push({
      level,
      orders: finer.map((number, index) => number - firsts.get(coarse[index])!),
    });
    parts = finer;
  }
  return telling;
}

/** Compare two pairs of numbers. */
const comparePairs = (
  [left, one]: readonly number[],
  [right, other]: readonly number[],
): number => left - right || one - other;
