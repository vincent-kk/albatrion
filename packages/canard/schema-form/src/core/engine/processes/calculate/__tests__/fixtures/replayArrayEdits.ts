import type { BlueprintSchema } from '../../../../structures/blueprint';
import { createDispatchTree } from '../../../../__tests__/fixtures/createDispatchTree';
import type { DispatchTestNode } from '../../../../__tests__/fixtures/createDispatchTree';
import { dispatchMount } from '../../../dispatch';
import { runOnStepReference } from './runOnStepReference';

/** Replay array operations and compare every settled result independently. */
export function replayArrayEdits(
  schema: BlueprintSchema,
  input: unknown,
  steps: readonly { apply: (root: DispatchTestNode) => unknown; append?: boolean; pop?: boolean }[],
  _select?: (root: DispatchTestNode) => DispatchTestNode,
): { candidate: DispatchTestNode } {
  return runOnStepReference(schema, () => {
    const { root } = createDispatchTree(schema);
    dispatchMount(root, input);
    for (const step of steps) step.apply(root);
    return { candidate: root };
  });
}
