import { expect } from 'vitest';

import { blueprint } from '../../blueprint/blueprint';
import type { BlueprintDiagnostic } from '../../blueprint/types/blueprint';
import type { BlueprintSchema } from '../../blueprint/types/schema';

/**
 * Verify that a named reference to its own resource compiles to a finite object template.
 * @param schema - Object declaration whose next property references its resource root
 * @param collect - Whether to install a sink for ordered blueprint diagnostics
 */
export function expectRecursiveBlueprint(
  schema: BlueprintSchema,
  collect: boolean,
): void {
  const diagnostics: BlueprintDiagnostic[] = [];
  const { nodes, root } = blueprint(
    schema,
    collect ? { collect: (diagnostic) => diagnostics.push(diagnostic) } : {},
  );

  expect(nodes).toEqual([root]);
  expect(root.childEntries.map(({ name }) => name)).toEqual(['next']);
  expect(root.childEntries[0].node).toBe(root);
  expect(diagnostics).toEqual([]);
}
