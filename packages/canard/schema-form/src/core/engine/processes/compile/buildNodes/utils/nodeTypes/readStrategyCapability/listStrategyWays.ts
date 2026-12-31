import { joinNeeds } from '../../../../../../foundations/utils/conditions/joinNeeds';
import type { StrategyGates } from './readStrategyGates';

/** The most ways that are written out for one declaration: six levels of definitions that bring the next one twice. */
const WAYS_LIMIT = 64;

/**
 * List what a declaration needs on each way that brings it. Each joined condition multiplies the ways, so their number is no
 * measure of the schema.
 * @param gates - What the declaration needs.
 * @returns Undefined for more ways than are written out (`WAYS_LIMIT`); then nothing is proved about them.
 */
export function listStrategyWays({
  fixedAnswers,
  joinedNeeds,
}: StrategyGates): readonly StrategyGates[] | undefined {
  const count = joinedNeeds.reduce((product, { ways }) => product * ways.length, 1);
  if (count > WAYS_LIMIT) return undefined;
  return joinedNeeds.reduce<readonly StrategyGates[]>(
    (lists, { ways }) =>
      lists.flatMap((list) => ways.map((way) => joinNeeds(list, way))),
    [{ fixedAnswers, joinedNeeds: [] }],
  );
}
