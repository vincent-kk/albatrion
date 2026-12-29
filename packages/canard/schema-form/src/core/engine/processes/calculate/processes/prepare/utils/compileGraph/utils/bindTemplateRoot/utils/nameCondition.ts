import type { GateInput } from '../../../../../../../structures/contract/types/graphInput';

/** Name a condition by its address, polarity and distance from the root of the template. */
export const nameCondition = ({
  schemaPath,
  negated,
  host,
}: GateInput): string =>
  (negated ? '!' : '@') + host.climbSteps + ' ' + schemaPath;

/** Name the same condition with the other polarity. */
export const negateName = (name: string): string =>
  (name[0] === '!' ? '@' : '!') + name.slice(1);
