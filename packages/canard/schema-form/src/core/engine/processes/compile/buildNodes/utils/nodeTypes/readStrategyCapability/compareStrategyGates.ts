import type { StrategyGates } from './readStrategyGates';

/** The answers for the ways of joined conditions in one comparison. Several conditions can lead through one. */
type AnswersByWays = Map<readonly StrategyGates[], boolean>;

/** Tell whether a declaration applies whenever some conditions hold. */
export const implies = (
  known: StrategyGates,
  { fixed, joined }: StrategyGates,
  met: AnswersByWays = new Map(),
): boolean =>
  [...fixed].every(([key, polarity]) => known.fixed.get(key) === polarity) &&
  joined.every(
    ({ name, ways }) =>
      known.joined.some((each) => each.name === name) ||
      askOnce(met, ways, (way) => implies(known, way, met)),
  );

/** Tell whether a declaration can apply while some conditions hold. */
export const allowsTogether = (
  known: StrategyGates,
  { fixed, joined }: StrategyGates,
  met: AnswersByWays = new Map(),
): boolean =>
  [...fixed].every(([key, polarity]) => known.fixed.get(key) !== !polarity) &&
  joined.every(({ ways }) =>
    askOnce(met, ways, (way) => allowsTogether(known, way, met)),
  );

/** Tell whether one of the ways answers, and keep that. */
function askOnce(
  met: AnswersByWays,
  ways: readonly StrategyGates[],
  ask: (way: StrategyGates) => boolean,
): boolean {
  const answer = met.get(ways) ?? ways.some(ask);
  met.set(ways, answer);
  return answer;
}
