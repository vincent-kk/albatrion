import { afterEach, expect, it, vi } from 'vitest';

import { default as fixtures } from '../../__tests__/fixtures/ownedInlineMounts.json';
import { blueprint } from '../../compile';
import type { BlueprintSchema } from '../../../../structures/blueprint';

/** Mock only the external collection boundary; recursive analysis remains real. */
const counts = vi.hoisted(() => ({ calls: 0 }));

vi.mock('../utils/declarations/collectDeclarations', async (importOriginal) => {
  const original =
    await importOriginal<
      typeof import('../utils/declarations/collectDeclarations')
    >();
  return {
    collectDeclarations: (
      ...args: Parameters<typeof original.collectDeclarations>
    ) => {
      counts.calls++;
      return original.collectDeclarations(...args);
    },
  };
});

afterEach(() => {
  counts.calls = 0;
});

it('collects once for each node of a fixture and makes one fragment for each declaration', () => {
  for (const fixture of fixtures) {
    counts.calls = 0;
    const result = blueprint(
      structuredClone(fixture.schema) as BlueprintSchema,
    );
    const declarations = result.nodes.reduce(
      (total, node) => total + node.declarations.length,
      0,
    );
    expect(counts.calls).toBe(result.nodes.length);
    expect(result.fragments).toHaveLength(declarations);
  }
});
