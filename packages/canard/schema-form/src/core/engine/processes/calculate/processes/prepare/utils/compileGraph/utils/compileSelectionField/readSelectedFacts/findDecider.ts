import { SCHEMA_TYPE_NULL } from '@/schema-form/constants/jsonSchemaTypes';

import type {
  ContributionInput,
  EdgeInput,
  Kind,
} from '../../../../../../../structures/contract/types/graphInput';
import type { AppliedContributions } from '../../../../../../../structures/graph/types/selection';

/**
 * Find the declaration that gives a node its row, where the types that apply do not choose the node.
 * @param selected - The declarations that apply, in their order, each with the node that holds it.
 * @param typed - The one that decides the kinds of the field.
 * @param nodeKinds - The kinds that stand for the field.
 * @param edge - The node that stands for it.
 * @returns A declaration that gives one of these kinds besides null: the deciding one where it stands in the node, else the first that
 *   does. One that several nodes hold can be selected in another node alone, so those of the node go first. Undefined where none gives any.
 */
export function findDecider(
  selected: AppliedContributions['contributions'],
  typed: ContributionInput | undefined,
  nodeKinds: readonly Kind[],
  edge: EdgeInput,
): ContributionInput | undefined {
  const givers = selected.filter(({ input }) =>
    input.kinds?.names.some(
      (kind) => kind !== SCHEMA_TYPE_NULL && nodeKinds.includes(kind),
    ),
  );
  const inNode = givers.filter((giver) => giver.edge === edge);
  const list = inNode.length > 0 ? inNode : givers;
  return (list.find(({ input }) => input.id === typed?.id) ?? list[0])?.input;
}
