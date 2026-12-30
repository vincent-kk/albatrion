import type {
  PropertyDeclaration,
  SchemaFragment,
} from '../../../../../../structures/blueprint';
import { orderByWay } from '../../declarations/orderByWay';

/**
 * Put declarations that always apply in the order in which they are collected by their first way without a condition, to tell
 * which one contradicts those before it. Reads the ways up to the root of the form, so it serves a schema that is refused anyway.
 * @param fragments - The fragments with their ways.
 * @param declarations - The declarations, by their first way.
 * @returns A new list.
 */
export const orderUnconditional = (
  fragments: readonly Pick<SchemaFragment, 'ways'>[],
  declarations: readonly PropertyDeclaration[],
): readonly PropertyDeclaration[] =>
  orderByWay(fragments, declarations, (_, { gates }) =>
    gates.length === 0 ? false : undefined,
  );
