import { SCHEMA_TYPE_NULL } from '@/schema-form/constants/jsonSchemaTypes';

import type {
  ContributionInput,
  EdgeInput,
  Kind,
} from '../../../../../../../structures/contract/types/graphInput';

/**
 * Find the declaration that gives a node its row, where the types that apply do not choose the node.
 * @param selections - The declarations that apply, in their order.
 * @param typed - The one that decides the kinds of the field.
 * @param nodeKinds - The kinds that stand for the field.
 * @param edge - The node that stands for it.
 * @returns A declaration that gives one of these kinds besides null: the deciding one where it stands in the node, else the first that
 *   does. One that several nodes hold can be selected in another node alone, so those of the node go first. Undefined where none gives any.
 */
export function findDecider(
  selections: readonly ContributionInput[],
  typed: ContributionInput | undefined,
  nodeKinds: readonly Kind[],
  edge: EdgeInput,
): ContributionInput | undefined {
  const givers = selections.filter((input) =>
    input.kinds?.names.some(
      (kind) => kind !== SCHEMA_TYPE_NULL && nodeKinds.includes(kind),
    ),
  );
  const inNode = givers.filter(
    ({ authored }) => authored.node === edge.authored.node,
  );
  const list = inNode.length > 0 ? inNode : givers;
  return list.find(({ id }) => id === typed?.id) ?? list[0];
}
