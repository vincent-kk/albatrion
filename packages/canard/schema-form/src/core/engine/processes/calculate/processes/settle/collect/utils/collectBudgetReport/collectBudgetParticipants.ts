import type {
  BudgetDeclaration,
  BudgetParticipant,
} from '../../../../../structures/state/types/budgetParticipant';
import type { State } from '../../../../../structures/state/types/state';
import { formatPath } from '../../../../../structures/state/utils/address/formatPath';
import { readTypedPath } from '../../../../../structures/state/utils/address/readTypedPath';
import { orderByLayout } from '../../../utils/lifetimes/orderByLayout';
import { readSelectedHandler } from '../../../utils/selections/readSelectedHandler';

/**
 * Name the rules and conditions that changed in the last wave of a failed input, once per field and declaration.
 * @param state - The core state inside the failed input.
 * @returns The participants in layout order; a field's formula comes before its handler.
 */
export function collectBudgetParticipants(state: State): BudgetParticipant[] {
  const byField = new Map<number, BudgetDeclaration[]>();
  const add = (
    field: number,
    declaration: BudgetDeclaration | null | undefined,
  ): void => {
    if (!declaration) return;
    const known = byField.get(field);
    if (!known) byField.set(field, [declaration]);
    else if (!known.includes(declaration)) known.push(declaration);
  };
  for (const id of state.work.restlessRules) {
    const graph = state.template[id];
    const local = state.local[id];
    const owner = graph.owner[local];
    add(
      owner < 0 ? id : state.instanceMap[id][owner],
      graph.equationDeclarations?.get(local)?.(state, id),
    );
  }
  for (const id of state.work.restlessHandlers)
    add(id, readSelectedHandler(state, id)?.declaration);
  return orderByLayout(state, [], new Set(byField.keys())).flatMap((field) =>
    byField.get(field)!.map(({ schemaPath, kind }) => ({
      path: formatPath(readTypedPath(state, field)),
      schemaPath,
      kind,
    })),
  );
}
