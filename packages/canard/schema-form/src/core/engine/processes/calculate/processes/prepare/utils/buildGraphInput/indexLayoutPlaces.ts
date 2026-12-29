import type { ChildBinding } from '../../types/buildScope';
import type { PropertyDeclaration } from '../../../../../../structures/blueprint';

/**
 * Index where each declaration of an edge lays out its fields. The compiler asks once for every way to a template, and the
 * blueprint orders the declarations anew at every request.
 * @param child - The child's binding.
 * @returns The place of each own declaration; a declaration listed twice has its first one.
 */
export function indexLayoutPlaces({
  node,
  own,
}: ChildBinding): ReadonlyMap<PropertyDeclaration, number> {
  const order = node.readLayoutPlaces?.();
  const places = new Map<PropertyDeclaration, number>();
  own.forEach((declaration, index) => {
    if (places.has(declaration)) return;
    places.set(declaration, order?.get(node.declarations[index].id) ?? index);
  });
  return places;
}
