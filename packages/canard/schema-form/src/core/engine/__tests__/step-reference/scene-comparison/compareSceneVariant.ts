import { hasOwnProperty } from '@winglet/common-utils/lib';

import type {
  BoundaryScene,
  SceneMode,
} from '@/schema-form/core/__tests__/boundary-scenes/fixtures/types';

import { OutsideReferenceError } from '../OutsideReferenceError';
import { isRecord } from '../isRecord';
import { same } from '../same';
import type { Switches } from '../types';
import { readScene } from './readScene';
import type { Comparison, Difference } from './types';

/**
 * Compare one scene schema with the scene's supported target readings.
 * @param scene - Authored source and expected or pinned observations.
 * @param mode - Mode listed in the scene.
 * @param schema - Authored schema.
 * @param log - Values logged by the fixture callbacks.
 * @param switches - Reference interpretation options.
 * @returns Class, readings and diagnostic differences.
 */
export function compareSceneVariant(
  scene: BoundaryScene,
  mode: SceneMode,
  schema: unknown,
  log: unknown[],
  switches: Switches,
): Comparison {
  const expected =
    scene.state === 'open' ? (scene.pinned[mode] ?? {}) : scene.expected;
  const known = scene.state === 'known' ? scene.known[mode] : undefined;
  const errors: Difference[] = [];
  const differences: Difference[] = [];
  let readings: Record<string, unknown> = {};
  let unanswered: string[] = [];
  let outside: string | undefined;
  let hasExpectedError = false;
  try {
    if (!isRecord(schema)) throw new OutsideReferenceError('schema');
    ({ readings, unanswered } = readScene(scene, mode, schema, log, switches));
    for (const [probe, reference] of Object.entries(readings)) {
      const isThrown = probe === 'thrown' || probe.endsWith(': thrown');
      const wanted = mode === 'fresh' && isThrown ? undefined : expected[probe];
      const reading = {
        probe,
        reference,
        expected: wanted,
        ...(known && hasOwnProperty(known, probe)
          ? { known: known[probe] }
          : {}),
      };
      if (isThrown) {
        if (
          (Array.isArray(wanted) && wanted.length) ||
          (Array.isArray(reference) && reference.length)
        )
          errors.push(reading);
        if (Array.isArray(wanted) && wanted.length > 0) hasExpectedError = true;
        if (
          probe === 'thrown' &&
          !hasOwnProperty(expected, probe) &&
          Object.entries(expected).some(
            ([key, value]) =>
              (key.startsWith('names ') && value === true) ||
              (key === 'budget' && value !== undefined) ||
              (key === 'status' && value === 'degraded'),
          )
        ) {
          hasExpectedError = true;
          if (!Array.isArray(reference) || reference.length === 0)
            differences.push(reading);
          continue;
        }
      }
      if (
        !same(
          isThrown ? errorSites(reference) : reference,
          isThrown ? errorSites(wanted ?? []) : wanted,
        )
      )
        differences.push(reading);
    }
    if (
      unanswered.length > 0 &&
      !Object.keys(readings).some(
        (probe) => probe !== 'thrown' || scene.probes.includes(probe),
      )
    )
      outside = 'every probe is unsupported';
  } catch (error) {
    if (!(error instanceof OutsideReferenceError)) throw error;
    outside = error.keyword;
  }
  const classification = outside
    ? 'outside'
    : hasExpectedError
      ? differences.length
        ? 'error differs'
        : 'error as expected'
      : differences.length
        ? 'differs'
        : 'same';
  return {
    classification,
    readings,
    differences,
    unanswered,
    errors,
    ...(outside ? { outside } : {}),
  };
}

/**
 * Compare where errors occurred while allowing a different reference error name.
 * @param value - Thrown observation written as <site> <name> entries.
 * @returns The ordered error sites of the run.
 */
function errorSites(value: unknown): unknown {
  return Array.isArray(value)
    ? value.map((entry: unknown) =>
        typeof entry === 'string' ? entry.split(' ', 1)[0] : entry,
      )
    : value;
}
