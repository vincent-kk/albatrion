import type { StrategyGates } from './readStrategyGates';

/** The answers for the ways of joined conditions in one comparison. Several conditions can lead through one. */
type AnswersByWays = Map<readonly StrategyGates[], boolean>;

/** Tell whether two declarations can apply together: one way of each joined condition of either agrees with the other one. */
export const allowsTogether = (
  known: StrategyGates,
  asked: StrategyGates,
): boolean => agrees(known, asked) && agrees(asked, known);

/** Tell whether a declaration can apply by one of its ways while the fixed conditions of another one hold. */
const agrees = (
  known: StrategyGates,
  { fixed, joined }: StrategyGates,
  met: AnswersByWays = new Map(),
): boolean =>
  [...fixed].every(([key, polarity]) => known.fixed.get(key) !== !polarity) &&
  joined.every(({ ways }) => {
    const answer = met.get(ways) ?? ways.some((way) => agrees(known, way, met));
    met.set(ways, answer);
    return answer;
  });
