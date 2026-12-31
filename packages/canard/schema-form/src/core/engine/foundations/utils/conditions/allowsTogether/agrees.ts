import type { Needs } from '../types/needs';

/** The answers for the ways of joined conditions in one comparison. Several conditions can lead through one. */
type AnswersByWays = Map<readonly Needs[], boolean>;

/** Tell whether a declaration can apply by one of its ways while the fixed conditions of another one hold. */
export const agrees = (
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
