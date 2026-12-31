import { DECLARATION_ROLE_DECLARATION } from '@/schema-form/core/engine/foundations/constants/declaration';
import { EDGE_KIND_PROPERTY } from '@/schema-form/core/engine/foundations/constants/edgeKind';

import type { EdgeInput } from '../../../../../structures/contract/types/graphInput';
import type { Admission } from '../../../types/compileUnit';
import { listCycles } from './readAdmissionFeatures/listCycles';
import { type Binding, scanBindings } from './readAdmissionFeatures/scanBindings';
import { readBindingDeclaration } from './readBindingDeclaration';

/**
 * Read what the declarations of a form ask of the compiler, before it compiles them.
 * @param root - The authored root binding.
 * @returns The answers to the two questions about the whole form, the declarations that bear an alternative nothing chooses, and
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
        for (const address of listNames(edge)) recursiveProperties.add(address);
  }
  return {
    isUnconditional: !found.hasGate,
    opensVirtualGroups: !found.hasGate && (found.hasInjection || found.hasReference),
    recursiveProperties,
    alternativeBearers,
  };
}

/**
 * List the addresses that tell a property wherever it comes back. The first reference below it names it, and a template can put
 * its declarations in another order, so one that a piece names goes by the addresses that declare it as well.
 */
function listNames(edge: EdgeInput): readonly string[] {
  const name = readBindingDeclaration(edge);
  const declared = edge.contributions
    .filter(({ role }) => role === DECLARATION_ROLE_DECLARATION)
    .map(({ schemaPath }) => schemaPath);
  return declared.includes(name) ? [name] : [name, ...declared];
}

/** Tell whether a binding or one right below it bears an alternative. */
const bears = ({ bearsAlternative, children }: Binding): boolean =>
  bearsAlternative || children.some((child) => child.bearsAlternative);
