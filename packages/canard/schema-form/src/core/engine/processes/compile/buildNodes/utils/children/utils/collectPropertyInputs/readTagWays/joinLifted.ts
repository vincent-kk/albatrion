import { joinGates } from '../../../../../../../../structures/blueprint';
import type { AnalysisContext } from '../../../../../../types/analysis';
import type { LiftedWays } from '../readTagWays';

/**
 * Join the ways to stated tags, and those to the others.
 * @param context - Numbers joined conditions.
 * @param schemaPath - The authored address of the property that the tags read.
 * @param lifted - The ways.
 * @returns At most two, the stated tags first, however many ways lead to them.
 */
export const joinLifted = (
  { gateWays }: Pick<AnalysisContext, 'gateWays'>,
  schemaPath: string,
  lifted: readonly LiftedWays[],
): readonly LiftedWays[] =>
  lifted.length < 2
    ? lifted
    : [true, false].flatMap((isTagStated) => {
        const lists = lifted.flatMap((way) =>
          way.isTagStated === isTagStated ? [way.gates] : [],
        );
        return lists.length > 0
          ? [{ isTagStated, gates: joinGates(gateWays, schemaPath, lists) }]
          : [];
      });
