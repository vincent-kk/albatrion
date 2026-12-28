import { EDGE_KIND_PROPERTY } from '@/schema-form/core/engine/foundations/constants/edgeKind';

import type { EdgeInput } from '../../../../../../structures/contract/types/graphInput';
import type { Admission } from '../../../../types/compileUnit';
import { readBindingDeclaration } from '../readBindingDeclaration';
import { readBindingKey } from '../readBindingKey';
import { mayHoldChildren } from './mayHoldChildren';

/** The place of a binding that leads back to no binding above it. */
const CLOSED = Infinity;

/**
 * Visit the bindings of the layout, each expanded once, and collect their gates, handlers, references and the
 * properties on a cycle. Those are the strongly connected bindings (Tarjan), so the set belongs to the definitions and
 * not to the place through which the walk entered them.
 * @param root - The authored root binding.
 * @param isKeyed - Whether a binding is known by its key. A condition or a piece gives every expansion of one binding
 *   an edge of its own, so a walk by edges would follow every path through a definition that names itself.
 * @returns The facts; without keys, undefined as soon as an edge has a holder or comes back below itself.
 */
export function walkBindings(
  root: EdgeInput,
  isKeyed: boolean,
): Admission | undefined {
  let hasGate = false;
  let hasInjection = false;
  let hasReference = false;
  let recursiveProperties: Set<string> | undefined;
  /** The bindings whose cycle is not known to be complete, in the order of their first visit. */
  const open: { binding: EdgeInput | string; edge: EdgeInput }[] = [];
  const places = new Map<EdgeInput | string, number>();
  /** Visit a binding and return the first open place it leads back to, `CLOSED` for none. */
  function visit(edge: EdgeInput): number {
    if (edge.holder !== undefined) hasReference = true;
    if (hasReference && !isKeyed) return CLOSED;
    for (const { gates, inject } of edge.contributions) {
      if (gates.length > 0) hasGate = true;
      if (inject) hasInjection = true;
    }
    // The compiler asks no leaf for its layout, so asking here would build one for each.
    if (!mayHoldChildren(edge)) return CLOSED;
    const binding = isKeyed ? readBindingKey([edge]) : edge;
    const known = places.get(binding);
    if (known !== undefined) return known;
    const place = open.length;
    places.set(binding, place);
    open.push({ binding, edge });
    let first = CLOSED;
    const { properties, items, prefix } = edge.layout();
    for (const child of properties) first = Math.min(first, visit(child));
    if (items) for (const child of items) first = Math.min(first, visit(child));
    for (const position of prefix)
      for (const child of position) first = Math.min(first, visit(child));
    if (first < place) return first;
    const cycle = open.splice(place);
    for (const each of cycle) places.set(each.binding, CLOSED);
    if (first === CLOSED) return CLOSED;
    recursiveProperties ??= new Set();
    for (const each of cycle)
      if (each.edge.kind === EDGE_KIND_PROPERTY)
        recursiveProperties.add(readBindingDeclaration(each.edge));
    return CLOSED;
  }
  visit(root);
  if (!isKeyed && (hasReference || recursiveProperties)) return undefined;
  return {
    hasGate,
    hasInjection,
    hasReference,
    recursiveProperties,
    allowsSourceLayouts: !hasGate && (hasInjection || hasReference),
  };
}
