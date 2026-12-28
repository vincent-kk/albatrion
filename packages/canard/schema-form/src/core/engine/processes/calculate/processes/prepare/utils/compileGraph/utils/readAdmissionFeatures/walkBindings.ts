import { EDGE_KIND_PROPERTY } from '@/schema-form/core/engine/foundations/constants/edgeKind';

import type { EdgeInput } from '../../../../../../structures/contract/types/graphInput';
import type { Admission } from '../../../../types/compileUnit';
import { readBindingDeclaration } from '../readBindingDeclaration';
import { readBindingKey } from '../readBindingKey';
import { mayHoldChildren } from './mayHoldChildren';

/**
 * Visit the bindings of the layout, each expanded once, and collect their gates, handlers, references and back edges.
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
  const finished = new Set<EdgeInput | string>();
  const active = new Set<EdgeInput | string>();
  function visit(edge: EdgeInput): boolean {
    if (edge.holder !== undefined) hasReference = true;
    if (hasReference && !isKeyed) return false;
    for (const { gates, inject } of edge.contributions) {
      if (gates.length > 0) hasGate = true;
      if (inject) hasInjection = true;
    }
    // The compiler asks no leaf for its layout, so asking here would build one for each.
    if (!mayHoldChildren(edge)) return true;
    const binding = isKeyed ? readBindingKey([edge]) : edge;
    if (active.has(binding)) {
      recursiveProperties ??= new Set();
      if (edge.kind === EDGE_KIND_PROPERTY)
        recursiveProperties.add(readBindingDeclaration(edge));
      return isKeyed;
    }
    if (finished.has(binding)) return true;
    active.add(binding);
    const { properties, items, prefix } = edge.layout();
    const isWalked =
      properties.every(visit) &&
      (!items || items.every(visit)) &&
      prefix.every((position) => position.every(visit));
    active.delete(binding);
    finished.add(binding);
    return isWalked;
  }
  if (!visit(root)) return undefined;
  return {
    hasGate,
    hasInjection,
    hasReference,
    recursiveProperties,
    allowsSourceLayouts: !hasGate && (hasInjection || hasReference),
  };
}
