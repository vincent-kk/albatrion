import { expect } from 'vitest';

import { blueprint } from '../../compile';
import type { BlueprintDiagnostic } from '../../../../structures/blueprint';
import type { BlueprintSchema } from '../../../../structures/blueprint';

/**
 * Verify that a list of the resource itself compiles to a finite graph: the root, its list, and one row whose field is that
 * list again.
 * @param schema - Object declaration whose property `children` lists its resource root
 * @param collect - Whether to install a sink for ordered blueprint diagnostics
 */
export function expectRecursiveList(
  schema: BlueprintSchema,
  collect: boolean,
): void {
  const diagnostics: BlueprintDiagnostic[] = [];
  const { nodes, root } = blueprint(
    schema,
    collect ? { collect: (diagnostic) => diagnostics.push(diagnostic) } : {},
  );
  const list = root.childEntries[0].node;
  const row = list.item!;

  expect(nodes).toEqual([root, list, row]);
  for (const { childEntries } of [root, row]) {
    expect(childEntries.map(({ name }) => name)).toEqual(['children']);
    expect(childEntries[0].node).toBe(list);
  }
  expect(diagnostics).toEqual([]);
}
