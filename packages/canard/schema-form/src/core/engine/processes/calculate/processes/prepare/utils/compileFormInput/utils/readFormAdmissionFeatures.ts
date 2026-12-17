import {
  EDGE_KIND_PROPERTY,
} from '@/schema-form/core/engine/foundations/constants/edgeKind';

import type { EdgeInput } from '../../../../../structures/contract/types/formInput';
import { readBindingDeclaration } from './readBindingDeclaration';

/** Authored features that constrain whole-form admission. */
interface FormAdmissionFeatures {
  hasGate: boolean;
  hasInjection: boolean;
  hasReference: boolean;
  hasRecursiveReference: boolean;
  readonly recursiveProperties: Set<string>;
}

/**
 * Find authored gates, injection declarations and reference back edges in the finite layout.
 * @param root - The form's authored root binding.
 * @returns The whole-form facts and authored property bindings that recur.
 */
export function readFormAdmissionFeatures(root: EdgeInput): FormAdmissionFeatures {
  const features: FormAdmissionFeatures = {
    hasGate: false, hasInjection: false, hasReference: false, hasRecursiveReference: false, recursiveProperties: new Set(),
  };
  const visited = new Set<EdgeInput>();
  const active = new Set<string>();
  function collect(edge: EdgeInput): void {
    for (const { gates, authoredGate, injectTo } of edge.contributions) {
      if (authoredGate || gates.length > 0) features.hasGate = true;
      if (injectTo) features.hasInjection = true;
    }
    features.hasReference ||= edge.holder !== undefined;
    const declaration = readBindingDeclaration(edge);
    const binding = `${edge.kind}:${declaration}`;
    if (active.has(binding)) {
      features.hasReference = true;
      features.hasRecursiveReference = true;
      if (edge.kind === EDGE_KIND_PROPERTY) features.recursiveProperties.add(declaration);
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
  return features;
}
