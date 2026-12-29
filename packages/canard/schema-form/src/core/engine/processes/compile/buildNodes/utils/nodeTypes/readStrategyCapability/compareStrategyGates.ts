import type { StrategyGates } from './readStrategyGates';

/** Tell whether a declaration applies whenever some conditions hold. */
export const implies = (
  known: StrategyGates,
  { fixed, joined }: StrategyGates,
): boolean =>
  [...fixed].every(([key, polarity]) => known.fixed.get(key) === polarity) &&
  joined.every(
    ({ name, ways }) =>
      known.joined.some((each) => each.name === name) ||
      ways.some((way) => implies(known, way)),
  );

/** Tell whether a declaration can apply while some conditions hold. */
export const allowsTogether = (
  known: StrategyGates,
  { fixed, joined }: StrategyGates,
): boolean =>
  [...fixed].every(([key, polarity]) => known.fixed.get(key) !== !polarity) &&
  joined.every(({ ways }) => ways.some((way) => allowsTogether(known, way)));

/** Join what two declarations need, for the case that both apply. */
export const joinStrategyGates = (
  left: StrategyGates,
  right: StrategyGates,
): StrategyGates => ({
  fixed: new Map([...left.fixed, ...right.fixed]),
  joined: [...left.joined, ...right.joined],
});

/** List what a declaration needs on each way that brings it. */
export const listStrategyWays = (gates: StrategyGates): readonly StrategyGates[] =>
  gates.joined.reduce<readonly StrategyGates[]>(
    (lists, { ways }) =>
      lists.flatMap((list) => ways.map((way) => joinStrategyGates(list, way))),
    [{ fixed: gates.fixed, joined: [] }],
  );
