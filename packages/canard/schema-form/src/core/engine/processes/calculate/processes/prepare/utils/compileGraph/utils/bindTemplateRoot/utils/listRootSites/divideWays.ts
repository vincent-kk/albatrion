import { compareNumberLists } from '../../../../../../../../../../foundations/utils/compute/compareNumberLists';
import type { TemplateOrder } from '../../../../../../types/templatePlace';
import { findCuts } from './findCuts';
import type { SiteWay } from './types/siteWay';

/**
 * Divide ways to the root of a template into runs of which each stands before the next one, in both orders and at every place.
 * @param ways - The ways in any order. Those of one owner stay in one run.
 * @param above - The order of the root declarations of the enclosing template.
 * @returns The runs, each with its ways in the order they are written.
 */
export function divideWays<Owner extends object>(
  ways: readonly SiteWay<Owner>[],
  above: TemplateOrder | undefined,
): readonly (readonly SiteWay<Owner>[])[] {
  const sorted = ways.slice().sort(
    ({ way: left }, { way: right }) =>
      // A template that several places share lists the ways as the first place does.
      compareNumberLists(left.placed.rank, right.placed.rank) ||
      left.standing.position - right.standing.position,
  );
  let start = 0;
  return findCuts(sorted, above).map((end) => {
    const run = sorted.slice(start, end);
    start = end;
    return run;
  });
}
