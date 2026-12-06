import type { ReplayScene } from '../types';
import { smallerReplayValues } from './shrinkBorrowReplay/smallerReplayValues';
import { fewerReplayFields } from './shrinkBorrowReplay/fewerReplayFields';

const replaceValue = (scene: ReplayScene, value: unknown): ReplayScene => ({ ...scene, value });

/** @param scene - The current witness. @returns Single edits that reduce its model data. */
function* smallerValues(scene: ReplayScene): Iterable<ReplayScene> {
  for (const value of smallerReplayValues(scene.value)) yield replaceValue(scene, value);
  const operations = scene.operations ?? [];
  for (const [index, operation] of operations.entries()) {
    if (!('value' in operation) || operation.kind === 'context') continue;
    for (const value of smallerReplayValues(operation.value))
      yield { ...scene, operations: operations.map((item, at) => at === index ? { ...operation, value } : item) };
  }
}

/**
 * Reduce operations, schema fields and values while the same replay failure holds.
 * @param initial - Known failing scene
 * @param stillFails - Predicate that recognizes the original failing observation
 * @returns The first local minimum under the deterministic simplification order
 */
export function shrinkBorrowReplay(
  initial: ReplayScene,
  stillFails: (scene: ReplayScene) => boolean,
): ReplayScene {
  let scene = initial;
  let reduced = true;
  while (reduced) {
    reduced = false;
    for (const candidate of fewerOperations(scene)) {
      if (!stillFails(candidate)) continue;
      scene = candidate;
      reduced = true;
      break;
    }
    if (reduced) continue;
    for (const candidate of [...fewerReplayFields(scene.schema)].map((schema) => ({ ...scene, schema }))) {
      if (!stillFails(candidate)) continue;
      scene = candidate;
      reduced = true;
      break;
    }
    if (reduced) continue;
    for (const candidate of smallerValues(scene)) {
      if (!stillFails(candidate)) continue;
      scene = candidate;
      reduced = true;
      break;
    }
  }
  return scene;
}

/** @param scene - The current witness. @returns Scenes with each contiguous operation range removed. */
function* fewerOperations(scene: ReplayScene): Iterable<ReplayScene> {
  const operations = scene.operations ?? [];
  for (let width = operations.length; width >= 1; width = Math.floor(width / 2))
    for (let start = 0; start + width <= operations.length; start += width)
      yield { ...scene, operations: [...operations.slice(0, start), ...operations.slice(start + width)] };
}
