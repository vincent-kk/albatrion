import { SCHEMA_TYPE_ARRAY } from '@/schema-form/constants/jsonSchemaTypes';

import type { State } from '../../../../../../structures/state/types/state';
import type { LayoutProposal } from '../../../../../../structures/state/types/layoutProposal';
import type { ReactionAncestry } from '../../../../../../structures/state/types/reactionLineage';
import { fundSolveBirths } from '../../../../utils/budget/fundSolveBirths';

/**
 * Install a solved container, supplying every newly allocated lifetime with its admitting ancestry (MODEL 289).
 * @param state - The working solution and its operation journal.
 * @param id - The receiving field.
 * @param proposal - The calculated contents and their formula authority.
 * @param ancestry - The Solve ancestry extended with the materialization charge when one applies.
 * @param charged - Whether admission materializes a demanded recursive place.
 */
export function installLayoutProposal(state: State, id: number, proposal: LayoutProposal, ancestry: ReactionAncestry | undefined, charged = false): void {
  const injectionState = state.injections!;
  if (proposal.kind === SCHEMA_TYPE_ARRAY) {
    injectionState.arrays.add(id);
    if (proposal.value.length > state.items[id]!.length) {
      const changes = injectionState.extentChanges ??= new Map();
      changes.set(id, (changes.get(id) ?? 0) + 1);
    }
  } else if (charged && ancestry) injectionState.ancestry.set(id, ancestry);
  injectionState.writeAncestry = ancestry;
  injectionState.installingLayout = { id, authority: proposal.authority };
  try {
    state.installValue[id](state, id, proposal.value, false);
  } finally {
    injectionState.writeAncestry = undefined;
    injectionState.installingLayout = undefined;
  }
  fundSolveBirths(state, ancestry);
}
