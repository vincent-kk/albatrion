import type { ContributionInput } from '../../../../../../structures/contract/types/graphInput';
import { climbRank } from '../../../../../../structures/graph/utils/ranks/climbRank';
import { readCandidates } from '../../../../../../structures/graph/utils/ranks/readCandidates';
import type { EngineState } from '../../../../../../structures/state/types/engineState';
import type { State } from '../../../../../../structures/state/types/state';
import { listAppliedLast } from './listAppliedLast';
import { moveRank } from './moveRank';
import { readHolder } from './readHolder';

/**
 * Read where a declaration of a field stands among all of the form, as if every shared definition were written out at each
 * of its uses. Compiled ranks hold for the place that built a template first, so this follows the open form to its root.
 * It costs one step per level around the field, and only a report asks.
 * @param engineState - The compiled form.
 * @param state - The open form.
 * @param id - An occurrence at the address of the field.
 * @param declaration - One of the declarations of the field.
 * @returns The rank from the root of the form.
 */
export function readAuthoredRank(
  engineState: EngineState,
  state: State,
  id: number,
  declaration: ContributionInput,
): readonly number[] {
  const { facts, ranks } = engineState.compiled;
  const field = {
    graph: state.template[id],
    local: state.local[id],
    map: state.instanceMap[id],
  };
  const edges = readCandidates(facts, field);
  const edge = edges.find(({ contributions }) =>
    contributions.includes(declaration),
  );
  return climbRank(
    {
      facts,
      placeRank: ranks.placeRank,
      moveRank: (rank, compiled, here, isPlaced, use) =>
        moveRank(
          ranks.readRank,
          rank,
          compiled,
          listAppliedLast(state, use, here),
          isPlaced,
        ),
      readUse: (use) => readHolder(state, facts, use),
    },
    readHolder(state, facts, field),
    edge ?? edges[0],
    ranks.readRank(declaration),
    declaration.host.climbSteps > 0,
  );
}
