import type { ContributionInput } from '../../../../../../structures/contract/types/graphInput';
import { readStanding } from '../../../../../../structures/contract/utils/declarations/readStanding';
import { climbStanding } from '../../../../../../structures/graph/utils/ranks/climbStanding';
import { readCandidates } from '../../../../../../structures/graph/utils/ranks/readCandidates';
import type { EngineState } from '../../../../../../structures/state/types/engineState';
import type { State } from '../../../../../../structures/state/types/state';
import { listAppliedHeads } from './listAppliedHeads';
import { listRootHeads } from './listRootHeads';
import { moveStanding } from './moveStanding';
import { readHolder } from '../../../../utils/instances/readHolder';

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
  return climbStanding(
    {
      facts,
      placeStanding: ranks.placeStanding,
      moveStanding: (standing, compiled, here, isPlaced, use) =>
        moveStanding(
          ranks,
          standing,
          {
            compiled: listRootHeads(ranks, compiled, use.place!.template.owners!),
            here: [
              ...listRootHeads(ranks, here, use.place!.candidates),
              ...listAppliedHeads(state, use).filter((head) =>
                here.contributions.includes(head),
              ),
            ],
          },
          isPlaced,
        ),
      readUse: (use) => readHolder(state, facts, use),
    },
    readHolder(state, facts, field),
    edge ?? edges[0],
    readStanding(ranks, declaration),
    declaration.host.climbSteps > 0,
  ).rank;
}
