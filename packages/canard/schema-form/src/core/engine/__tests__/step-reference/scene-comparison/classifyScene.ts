import type { SceneMode } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/types';

import type { Switches } from '../types';
import { compareSceneVariant } from './compareSceneVariant';
import type { CatalogueEntry, Classification, Comparison } from './types';

/**
 * Compare a catalogue scene with its required or pinned observations.
 * @param entry - Source fixture and its authored scene.
 * @param mode - Mode listed in the scene.
 * @param switches - One policy setting to compare with the default behavior.
 * @returns Exact readings and class.
 */
export function classifyScene(
  entry: CatalogueEntry,
  mode: SceneMode,
  switches: Switches = {},
): {
  classification: Classification;
  comparison: Comparison;
} {
  const { scene } = entry;
  const log: unknown[] = [];
  const source =
    typeof scene.schema === 'function'
      ? scene.schema((value) => log.push(value))
      : scene.schema;
  const comparison = compareSceneVariant(scene, mode, source, log, switches);
  return { classification: comparison.classification, comparison };
}
