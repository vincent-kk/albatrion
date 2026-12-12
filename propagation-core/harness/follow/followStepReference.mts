// Unit H2: loaded by harness/plugin.mts in place of the product fixture settle/__tests__/fixtures/followStepReference.ts
// (new arm only). A judge follows the engine that ran: the product's own follower (imported under its absolute path,
// which the plugin leaves alone) follows the roots on the product, harness/follow/followContractEngine.mts the roots on
// the new engine. Each restore appends the two compared counts and the new engine's operation count of the follower's
// span to out/h2-follow.jsonl of this copy.
import { appendFileSync } from 'node:fs';

import { expect } from 'vitest';

import type { Switches } from '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form/src/core/engine/__tests__/step-reference/types.ts';
import type { BlueprintSchema } from '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form/src/core/engine/blueprint/index.ts';
import { compareSettlementReading } from '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form/src/core/engine/settle/__tests__/fixtures/compareSettlementReading.ts';
import {
  followStepReference as followProduct,
  type StepReferenceFollower,
} from '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form/src/core/engine/settle/__tests__/fixtures/followStepReference.ts';
import { observeEngineOperations } from './engineObservers.mts';
import { followContractEngine } from './followContractEngine.mts';

export type { StepReferenceFollower };

const LOG = '/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15/out/h2-follow.jsonl';

/**
 * Replay every operation either engine settles on the model's reference and compare the readings; the product's
 * roots through the product's follower, the new engine's roots through the contract follower.
 * @param schema - Authored record schema of the one tree whose operations are followed
 * @param compare - Comparison of one settled product operation; its contract counterpart serves the new engine's roots
 * @param switches - Reference settings the form needs
 * @returns The follower; call `restore` when the tree's history ends
 */
export function followStepReference(
  schema: BlueprintSchema,
  compare: Parameters<typeof followProduct>[1] = compareSettlementReading,
  switches: Switches = {},
): StepReferenceFollower {
  const product = followProduct(schema, compare, switches);
  const contract = followContractEngine(schema, compare, switches);
  let coreOperations = 0;
  const detachCount = observeEngineOperations(() => {
    coreOperations++;
    return undefined;
  });
  return {
    check() {
      let first: unknown;
      for (const follower of [product, contract])
        try {
          follower.check();
        } catch (error) {
          first ??= error;
        }
      if (first !== undefined) throw first;
    },
    get compared() {
      return product.compared + contract.compared;
    },
    get outside() {
      return product.outside ?? contract.outside;
    },
    restore() {
      product.restore();
      contract.restore();
      detachCount();
      const { testPath, currentTestName } = expect.getState();
      appendFileSync(LOG, JSON.stringify({ file: testPath, test: currentTestName, product: product.compared, core: contract.compared, coreOperations, outside: product.outside ?? contract.outside }) + '\n');
    },
  };
}
