import type { StrategyGates } from './readStrategyGates';

/** Join what two declarations need, for the case that both apply. */
export const joinStrategyGates = (
  left: StrategyGates,
  right: StrategyGates,
): StrategyGates => ({
  fixed: new Map([...left.fixed, ...right.fixed]),
  joined: [...left.joined, ...right.joined],
});
