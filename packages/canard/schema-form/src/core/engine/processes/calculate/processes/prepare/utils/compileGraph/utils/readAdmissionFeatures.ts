import { EDGE_KIND_PROPERTY } from '@/schema-form/core/engine/foundations/constants/edgeKind';

import type { EdgeInput } from '../../../../../structures/contract/types/graphInput';
import type { Admission } from '../../../types/compileUnit';
import { listCycles } from './readAdmissionFeatures/listCycles';
import { type Binding, scanBindings } from './readAdmissionFeatures/scanBindings';
import { readBindingDeclaration } from './readBindingDeclaration';

/**
 * Read what the declarations of a form ask of the compiler, before it compiles them.
 * @param root - The authored root binding.
 * @returns The answer to the one question about the whole form, the declarations that bear an alternative nothing chooses, and
 *   the authored properties on a cycle.
 */
export function readAdmissionFeatures(root: EdgeInput): Admission {
  const { bindings, alternativeLeaves, ...found } = scanBindings(root);
  const recursiveProperties = new Set<string>();
  const alternativeBearers = new Set(alternativeLeaves);
  for (const cycle of bindings.length ? listCycles(bindings[0]) : []) {
    // Every binding of a cycle is below every other, and those that a cycle leads to are answered before it.
    if (cycle.some(bears))
      for (const binding of cycle) {
        binding.bearsAlternative = true;
        for (const { schemaPath } of binding.edge.contributions)
          alternativeBearers.add(schemaPath);
      }
    if (cycle.length === 1 && !cycle[0].children.includes(cycle[0])) continue;
    for (const { edge } of cycle)
      if (edge.kind === EDGE_KIND_PROPERTY)
        recursiveProperties.add(readBindingDeclaration(edge));
  }
  return {
    opensSourceRoutes: !found.hasGate && (found.hasInjection || found.hasReference),
    recursiveProperties,
    alternativeBearers,
  };
}

/** Tell whether a binding or one right below it bears an alternative. */
const bears = ({ bearsAlternative, children }: Binding): boolean =>
  bearsAlternative || children.some((child) => child.bearsAlternative);
