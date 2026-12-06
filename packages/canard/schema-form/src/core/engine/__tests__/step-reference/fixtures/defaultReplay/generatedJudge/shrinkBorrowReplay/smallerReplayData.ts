import type { ReplayScene } from '../../types';
import { smallerReplayValues } from './smallerReplayValues';

/**
 * Simplify the mount context and the data supplied to each generated operation.
 * @param scene - The current witness
 * @returns Single edits that reduce its model data or context
 */
export function* smallerReplayData(scene: ReplayScene): Iterable<ReplayScene> {
  for (const value of smallerReplayValues(scene.value)) yield { ...scene, value };
  for (const value of smallerReplayValues(scene.context))
    yield { ...scene, context: value as ReplayScene['context'] };
  const operations = scene.operations ?? [];
  for (const [index, operation] of operations.entries()) {
    if (!('value' in operation)) continue;
    for (const value of smallerReplayValues(operation.value))
      yield { ...scene, operations: operations.map((item, at) => at === index ? { ...operation, value } as typeof operation : item) };
  }
}
