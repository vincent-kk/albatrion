import { EDGE_KIND_PROPERTY } from '@/schema-form/core/engine/foundations/constants/edgeKind';

import type { EdgeInput } from '../../../../../../structures/contract/types/graphInput';
import type { Admission } from '../../../../types/compileUnit';
import { isAlternative } from '../isAlternative';
import { readBindingDeclaration } from '../readBindingDeclaration';
import { readBindingKey } from '../readBindingKey';
import { mayHoldChildren } from './mayHoldChildren';

/** The place of a binding that leads back to no binding above it. */
const CLOSED = Infinity;

/** A binding that can hold children. */
interface Binding {
  readonly edge: EdgeInput;
  /** Its place among the bindings whose cycle is not known to be complete, in the order of their first visit. */
  place: number;
  /** Whether it or a field below comes from an alternative nothing chooses; final once the binding is closed. */
  bearsAlternative: boolean;
}

/**
 * Visit the bindings of the layout, each expanded once, and collect what the one question about the form asks, the
 * declarations that bear an alternative nothing chooses and the properties on a cycle. Those are the strongly connected bindings (Tarjan), so the set belongs to the definitions and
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
  let isRecursive = false;
  const recursiveProperties = new Set<string>();
  const alternativeBearers = new Set<string>();
  const open: Binding[] = [];
  const bindings = new Map<EdgeInput | string, Binding>();
  /** Note a binding that bears an alternative, for its own declarations and for the binding above it. */
  function bear({ contributions }: EdgeInput, above?: Binding): void {
    for (const { schemaPath } of contributions)
      alternativeBearers.add(schemaPath);
    if (above) above.bearsAlternative = true;
  }
  /** Visit a binding and return the first open place it leads back to, `CLOSED` for none. */
  function visit(edge: EdgeInput, above?: Binding): number {
    if (edge.holder !== undefined) hasReference = true;
    if (hasReference && !isKeyed) return CLOSED;
    for (const contribution of edge.contributions) {
      if (contribution.gates.length > 0) hasGate = true;
      if (contribution.inject) hasInjection = true;
    }
    const bearsAlternative = edge.contributions.some(isAlternative);
    // The compiler asks no leaf for its layout, so asking here would build one for each.
    if (!mayHoldChildren(edge)) {
      if (bearsAlternative) bear(edge, above);
      return CLOSED;
    }
    const key = isKeyed ? readBindingKey([edge]) : edge;
    const known = bindings.get(key);
    if (known) {
      if (known.bearsAlternative) bear(edge, above);
      return known.place;
    }
    const place = open.length;
    const binding: Binding = { edge, place, bearsAlternative };
    bindings.set(key, binding);
    open.push(binding);
    let first = CLOSED;
    const { properties, items, prefix } = edge.layout();
    for (const child of [...properties, ...(items ?? []), ...prefix.flat()])
      first = Math.min(first, visit(child, binding));
    if (first < place) return first;
    const cycle = open.splice(place);
    // Every binding of a cycle is below every other.
    const isBearer = cycle.some((each) => each.bearsAlternative);
    for (const each of cycle) {
      each.place = CLOSED;
      each.bearsAlternative = isBearer;
      if (isBearer) bear(each.edge, above);
    }
    if (first === CLOSED) return CLOSED;
    isRecursive = true;
    for (const each of cycle)
      if (each.edge.kind === EDGE_KIND_PROPERTY)
        recursiveProperties.add(readBindingDeclaration(each.edge));
    return CLOSED;
  }
  visit(root);
  if (!isKeyed && (hasReference || isRecursive)) return undefined;
  return {
    opensSourceRoutes: !hasGate && (hasInjection || hasReference),
    recursiveProperties,
    alternativeBearers,
  };
}
