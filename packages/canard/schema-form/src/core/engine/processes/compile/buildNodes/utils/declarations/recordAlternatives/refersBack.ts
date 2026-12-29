import type { PropertyDeclaration } from '../../../../../../structures/blueprint';

/**
 * Tell whether the reference of an alternative leads to what holds it, so that it adds nothing: its target is not collected.
 * @param alternative - The alternative.
 * @param pieces - By the fragment that holds them, the declarations inside the shape.
 */
export const refersBack = (
  { schema, fragmentId, order }: PropertyDeclaration,
  pieces: ReadonlyMap<number, readonly PropertyDeclaration[]>,
): boolean =>
  typeof schema === 'object' &&
  schema.$ref !== undefined &&
  !pieces.get(fragmentId)?.some((piece) => piece.order.length === order.length);
