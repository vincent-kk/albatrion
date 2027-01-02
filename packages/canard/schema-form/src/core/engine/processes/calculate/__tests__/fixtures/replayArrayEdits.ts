import { createDispatchTree } from '../../../../__tests__/fixtures/createDispatchTree';
import type { DispatchTestNode } from '../../../../__tests__/fixtures/createDispatchTree';
import type { BlueprintSchema } from '../../../../structures/blueprint';
import { dispatchMount } from '../../../dispatch';
import { runOnStepReference } from './runOnStepReference';
import type { runOnWaveReference } from './runOnWaveReference';

/**
 * Replay array operations and compare every settled result independently. The wave reference judges the arrays without
 * `items`, for which the step reference has no array methods.
 */
export function replayArrayEdits(
  schema: BlueprintSchema,
  input: unknown,
  steps: readonly {
    apply: (root: DispatchTestNode) => unknown;
    append?: boolean;
    pop?: boolean;
  }[],
  _select?: (root: DispatchTestNode) => DispatchTestNode,
  follow:
    | typeof runOnStepReference
    | typeof runOnWaveReference = runOnStepReference,
): { candidate: DispatchTestNode } {
  return follow(schema, () => {
    const { root } = createDispatchTree(schema);
    dispatchMount(root, input);
    for (const step of steps) step.apply(root);
    return { candidate: root };
  });
}
