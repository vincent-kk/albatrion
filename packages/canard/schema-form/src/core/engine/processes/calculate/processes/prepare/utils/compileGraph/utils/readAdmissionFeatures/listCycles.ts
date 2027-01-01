import type { Binding } from './scanBindings';

/** The place of a binding that leads back to no binding above it. */
const CLOSED = Infinity;

/**
 * Divide the bindings into those that lead to one another (Tarjan's strongly connected components). A group belongs to the
 * definitions and not to the place through which the form entered them.
 * @param root - The binding that leads to all others.
 * @returns Every group, the ones below before those that lead to them; a binding on no cycle is a group of its own.
 */
export function listCycles(root: Binding): readonly (readonly Binding[])[] {
  const groups: Binding[][] = [];
  const open: Binding[] = [];
  const places = new Map<Binding, number>();
  /** Visit a binding and return the first open place it leads back to, `CLOSED` for none. */
  function visit(binding: Binding): number {
    const known = places.get(binding);
    if (known !== undefined) return known;
    const place = open.push(binding) - 1;
    places.set(binding, place);
    let first = place;
    for (const child of binding.children) first = Math.min(first, visit(child));
    if (first < place) return first;
    const group = open.splice(place);
    for (const each of group) places.set(each, CLOSED);
    groups.push(group);
    return CLOSED;
  }
  visit(root);
  return groups;
}
