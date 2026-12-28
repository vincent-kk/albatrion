import {
  EDGE_KIND_PROPERTY,
} from '@/schema-form/core/engine/foundations/constants/edgeKind';

import type { EdgeInput } from '../../../../../structures/contract/types/graphInput';
import type { Admission } from '../../../types/compileUnit';
import { readBindingDeclaration } from './readBindingDeclaration';
import { readBindingKey } from './readBindingKey';

/**
 * Find effective gates, injection declarations and reference back edges in the finite layout.
 * @param root - The authored root binding.
 * @returns The whole-form facts and authored property bindings that recur.
 */
export function readAdmissionFeatures(root: EdgeInput): Admission {
  let hasGate = false;
  let hasInjection = false;
  let hasReference = false;
  let recursiveProperties: Set<string> | undefined;
  const visited = new Set<EdgeInput>();
  const active = new Set<string>();
  function collect(edge: EdgeInput): void {
    if (edge.holder !== undefined) hasReference = true;
    for (const { gates, inject } of edge.contributions) {
      if (gates.length > 0) hasGate = true;
      if (inject) hasInjection = true;
    }
    const binding = readBindingKey([edge]);
    if (active.has(binding)) {
      recursiveProperties ??= new Set();
      if (edge.kind === EDGE_KIND_PROPERTY) recursiveProperties.add(readBindingDeclaration(edge));
      return;
    }
    if (visited.has(edge)) return;
    active.add(binding);
    const layout = edge.layout();
    layout.properties.forEach(collect);
    layout.items?.forEach(collect);
    for (const position of layout.prefix) position.forEach(collect);
    active.delete(binding);
    visited.add(edge);
  }
  collect(root);
  return {
    hasGate,
    hasInjection,
    hasReference,
    recursiveProperties,
    allowsSourceLayouts: !hasGate && (hasInjection || hasReference),
  };
}
