import type { Needs } from './types/needs';

/** The answers for the ways of joined conditions in one comparison. Several conditions can lead through one. */
type AnswersByWays = Map<readonly Needs[], boolean>;

/**
 * Tell whether two declarations can apply together: one way of each joined condition of either agrees with the other one.
 * @param known - What the one needs.
 * @param asked - What the other one needs.
 */
export const allowsTogether = (known: Needs, asked: Needs): boolean =>
  agrees(known, asked) && agrees(asked, known);

/** Tell whether a declaration can apply by one of its ways while the fixed conditions of another one hold. */
const agrees = (
  known: Needs,
  { fixed, joined }: Needs,
  met: AnswersByWays = new Map(),
): boolean =>
  [...fixed].every(
    ([key, polarity]) => known.fixed.get(key) !== !polarity,
  ) &&
  joined.every(({ ways }) => {
    const answer =
      met.get(ways) ?? ways.some((way) => agrees(known, way, met));
    met.set(ways, answer);
    return answer;
  });
