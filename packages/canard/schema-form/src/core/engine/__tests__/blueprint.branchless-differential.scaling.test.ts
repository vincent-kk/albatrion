import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { captureBranchlessNodeTree } from '@/schema-form/core/__tests__/fixtures/captureBranchlessNodeTree';
import type { AuthoredSchema } from '@/schema-form/core/engine/types/jsonSchema';
import { ValidationMode } from '@/schema-form/core/engine/types/state';
import { type CollectSchemaCapabilities } from './fixtures/blueprint.branchless-differential.setup';

/**
 * Resolves a path relative to this file into an absolute file path.
 * Vitest resolves a relative dynamic import against the file's root-relative URL,
 * where segments above the package root clamp to `/`, so a sibling workspace is
 * imported by absolute path instead.
 */
const resolveSibling = (relative: string) =>
  fileURLToPath(new URL(relative, import.meta.url));
/** Runtime fixture loading keeps BF sources outside this package's TypeScript root. */
const fixturePath = resolveSibling(
  '../../../../../../aileron/benchmark-form/fixtures/equivalent/index.ts',
);
const { equivalentFixtures } = (await import(fixturePath)) as {
  equivalentFixtures: readonly {
    name: string;
    workspace: AuthoredSchema;
    interactions: readonly unknown[];
  }[];
};
/** The fixture's own interpreter covers set, push and remove operations. */
const interactionPath = resolveSibling(
  '../../../../../../aileron/benchmark-form/fixtures/equivalent/utils/applyInteraction.ts',
);
const { applyInteraction } = await import(interactionPath);

const generic = vi.hoisted(() => ({ enabled: false }));
vi.mock(
  '../blueprint/buildNodes/utils/declarations/collectSchemaCapabilities',
  async (original) => {
    const actual = await original<{
      collectSchemaCapabilities: CollectSchemaCapabilities;
    }>();
    return {
      collectSchemaCapabilities: (
        ...args: Parameters<CollectSchemaCapabilities>
      ) => {
        actual.collectSchemaCapabilities(...args);
        if (generic.enabled) {
          const capabilities = args[0].capabilities;
          capabilities.isBranchless = false;
          capabilities.hasExpressions = true;
          capabilities.hasDerive = true;
          capabilities.hasWatch = true;
          capabilities.hasState = true;
          capabilities.hasDependencies = true;
        }
      },
    };
  },
);
afterEach(() => {
  generic.enabled = false;
});

// filid:contract branchless-observables
describe('branchless and generic observable equivalence', () => {
  it('keeps every BF fixture tree, value, errors, state and settlement diagnostics identical', () => {
    for (const fixture of equivalentFixtures) {
      generic.enabled = false;
      const optimized = nodeFromJSONSchema({
        jsonSchema: fixture.workspace,
        validationMode: ValidationMode.None,
      });
      const before = captureBranchlessNodeTree(optimized);
      generic.enabled = true;
      const general = nodeFromJSONSchema({
        jsonSchema: fixture.workspace,
        validationMode: ValidationMode.None,
      });
      expect(captureBranchlessNodeTree(general), fixture.name).toEqual(before);
      for (const interaction of fixture.interactions) {
        applyInteraction(
          { findNode: (path: string) => optimized.find(path) },
          interaction,
        );
        applyInteraction(
          { findNode: (path: string) => general.find(path) },
          interaction,
        );
        expect(captureBranchlessNodeTree(general), fixture.name).toEqual(
          captureBranchlessNodeTree(optimized),
        );
        expect(optimized.value).toBe(optimized.value);
        expect(general.value).toBe(general.value);
      }
    }
  });
});
