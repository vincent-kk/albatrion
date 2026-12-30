import type { Needs } from './types/needs';

/** Tells whether two conditions, given by their names, never hold at once although neither is the opposite of the other. */
type ExclusionReader = (one: string, other: string) => boolean;

/** The answers for the ways of joined conditions in one comparison. Several conditions can lead through one. */
type AnswersByWays = Map<readonly Needs[], boolean>;

/**
 * Tell whether two declarations can apply together: one way of each joined condition of either agrees with the other one.
 * @param known - What the one needs.
 * @param asked - What the other one needs.
 * @param excludes - What is known of two different conditions; without it they are taken to be able to hold at once.
 */
export const allowsTogether = (
  known: Needs,
  asked: Needs,
  excludes?: ExclusionReader,
): boolean =>
  agrees(known, asked, excludes) && agrees(asked, known, excludes);

/** Tell whether a declaration can apply by one of its ways while the fixed conditions of another one hold. */
const agrees = (
  known: Needs,
  { fixed, joined }: Needs,
  excludes: ExclusionReader | undefined,
  met: AnswersByWays = new Map(),
): boolean =>
  [...fixed].every(
    ([key, polarity]) =>
      known.fixed.get(key) !== !polarity &&
      !(
        excludes &&
        polarity &&
        [...known.fixed].some(([other, holds]) => holds && excludes(key, other))
      ),
  ) &&
  joined.every(({ ways }) => {
    const answer =
      met.get(ways) ?? ways.some((way) => agrees(known, way, excludes, met));
    met.set(ways, answer);
    return answer;
  });
