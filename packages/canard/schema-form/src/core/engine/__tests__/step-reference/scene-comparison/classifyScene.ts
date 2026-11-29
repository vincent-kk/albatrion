import type { SceneMode } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/types';

import { isRecord } from '../isRecord';
import type { Switches } from '../types';
import { compareSceneVariant } from './compareSceneVariant';
import { stripUnsetValue } from './stripUnsetValue';
import type { CatalogueEntry, Classification, Comparison } from './types';

/**
 * Compare a catalogue scene with its required or pinned observations.
 * @param entry - Source fixture and its authored scene.
 * @param mode - Mode listed in the scene.
 * @param switches - One policy setting to compare with the default behavior.
 * @returns Exact readings, class, and the supplemental stripped run when applicable.
 */
export function classifyScene(
  entry: CatalogueEntry,
  mode: SceneMode,
  switches: Switches = {},
): {
  classification: Classification;
  comparison: Comparison;
  stripped?: Comparison;
} {
  const { scene } = entry;
  const log: unknown[] = [];
  const source =
    typeof scene.schema === 'function'
      ? scene.schema((value) => log.push(value))
      : scene.schema;
  const stripped = isRecord(source) ? stripUnsetValue(source) : undefined;
  const comparison = compareSceneVariant(scene, mode, source, log, switches);
  return stripped?.hasUnset
    ? {
        classification: 'unset',
        comparison,
        stripped: compareSceneVariant(
          scene,
          mode,
          stripped.schema,
          log,
          switches,
        ),
      }
    : { classification: comparison.classification, comparison };
}
