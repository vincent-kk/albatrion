import { expect } from 'vitest';

import { blueprint } from '../../compile';
import type { BlueprintDiagnostic } from '../../../../structures/blueprint';
import type { BlueprintSchema } from '../../../../structures/blueprint';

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

  // The root is written in place, and every level below it comes by the reference.
  const level = root.childEntries[0].node;
  expect(nodes).toEqual([root, level]);
  for (const { childEntries } of nodes) {
    expect(childEntries.map(({ name }) => name)).toEqual(['next']);
    expect(childEntries[0].node).toBe(level);
  }
  expect(diagnostics).toEqual([]);
}
