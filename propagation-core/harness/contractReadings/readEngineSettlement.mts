// Unit H3: loaded by harness/plugin.mts in place of the product fixture __tests__/fixtures/readEngineSettlement.ts (new
// arm). A product root gets the original (imported under its absolute path, which the plugin leaves alone). For a root
// on the new engine the contract answers `isDiagnostic` (diagnosticEndpoints.mts); `baselineFields`, `publishedFields`,
// `memory` and `instances` are product maps keyed by the product's instance ids (field readings with `context`,
// `effectiveSchema`, default-mark memory) with no contract member, so reading them throws NotOnContract(<field>).
import { readEngineSettlement as readProductSettlement } from '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form/src/core/engine/__tests__/fixtures/readEngineSettlement.ts';
import type { FieldNode } from '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form/src/core/surface/index.ts';
import { isDiagnosticEndpoint } from './diagnosticEndpoints.mts';
import { NotOnContract } from './NotOnContract.mts';
import { readContractEngine } from './readContractEngine.mts';

/**
 * Read the maps exposed by the mounted engine's settlement state, or, for a root on the new engine, the members the
 * contract carries.
 * @param root - A field whose root has already settled.
 * @returns The product's record, or for the new engine one whose fields without a contract member throw on read
 * @throws Error from the original for a product root that has not settled
 */
export function readEngineSettlement(root: FieldNode): ReturnType<typeof readProductSettlement> {
  const engine = readContractEngine(root);
  if (!engine) return readProductSettlement(root);
  return {
    get baselineFields(): never {
      throw new NotOnContract('baselineFields');
    },
    get publishedFields(): never {
      throw new NotOnContract('publishedFields');
    },
    isDiagnostic: isDiagnosticEndpoint(engine),
    get memory(): never {
      throw new NotOnContract('memory');
    },
    get instances(): never {
      throw new NotOnContract('instances');
    },
  };
}
