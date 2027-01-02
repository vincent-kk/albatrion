import type {
  PropertyDeclaration,
  SchemaFragment,
} from '../../../../../../structures/blueprint';
import { orderByWay } from '../../declarations/orderByWay';

/**
 * Put declarations that always apply in the order in which they are collected by their first way without a condition, to tell
 * which one contradicts those before it and which one gives the field its kinds where none states a type. Reads the ways up to the
 * root of the form, so a field with a type does not ask.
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
