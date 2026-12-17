import { SCHEMA_TYPE_ARRAY } from '@/schema-form/constants/jsonSchemaTypes';

import type { Form } from '../../../../../../structures/state/types/form';
import type { LayoutProposal } from '../../../../../../structures/state/types/layoutProposal';
import type { ReactionAncestry } from '../../../../../../structures/state/types/reactionLineage';
import { fundSolveBirths } from '../../../../utils/budget/fundSolveBirths';

/**
 * Install a solved container, supplying every newly allocated lifetime with its admitting ancestry (MODEL 289).
 * @param form - The working solution and its operation journal.
 * @param id - The receiving field.
 * @param proposal - The calculated contents and their formula authority.
 * @param ancestry - The Solve ancestry extended with the materialization charge when one applies.
 * @param charged - Whether admission materializes a demanded recursive place.
 */
export function installLayoutProposal(form: Form, id: number, proposal: LayoutProposal, ancestry: ReactionAncestry | undefined, charged = false): void {
  const state = form.injections!;
  if (proposal.kind === SCHEMA_TYPE_ARRAY) {
    state.arrays.add(id);
    if (proposal.value.length > form.items[id]!.length) {
      const changes = state.extentChanges ??= new Map();
      changes.set(id, (changes.get(id) ?? 0) + 1);
    }
  } else if (charged && ancestry) state.ancestry.set(id, ancestry);
  state.writeAncestry = ancestry;
  state.installingLayout = { id, authority: proposal.authority };
  try {
    form.installValue[id](form, id, proposal.value, false);
  } finally {
    state.writeAncestry = undefined;
    state.installingLayout = undefined;
  }
  fundSolveBirths(form, ancestry);
}
