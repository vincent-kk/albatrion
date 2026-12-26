import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';
import { DECLARATION_SCOPE_NODE } from '@/schema-form/core/engine/foundations/constants/declaration';

import type { PropertyDeclaration } from '../../../../../../structures/blueprint';

/**
 * Collect the `active` conditions authored for a field itself. A fragment inherits them from the declaration it belongs
 * to, beside its own `active`, which decides only whether the fragment applies.
 * @param own - The field's own declarations, fragments included.
 * @returns The authored addresses of the conditions its non-fragment declarations and their references state.
 */
export function collectFieldActives(
  own: readonly PropertyDeclaration[],
): ReadonlySet<string> {
  const actives = new Set<string>();
  for (const { scope, gates } of own)
    if (scope === DECLARATION_SCOPE_NODE)
      for (const { kind, hostEdges, schemaPath } of gates)
        if (kind === CONTROL_KEY.active && hostEdges.length === 0)
          actives.add(schemaPath);
  return actives;
}
