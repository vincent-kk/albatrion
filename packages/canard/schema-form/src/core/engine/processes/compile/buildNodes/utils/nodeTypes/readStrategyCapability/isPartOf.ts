import type { PropertyDeclaration } from '../../../../../../structures/blueprint';

/**
 * Tell whether what belongs to some shape of an address (`belongsToShape`) belongs to this one. Its place in the authored
 * order starts with the place of its shape.
 * @param declaration - A declaration that belongs to a shape.
 * @param shape - A shape of the same address.
 */
export const isPartOf = (
  { order }: PropertyDeclaration,
  shape: PropertyDeclaration,
): boolean => shape.order.every((place, index) => place === order[index]);
