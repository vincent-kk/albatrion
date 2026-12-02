import { expect } from 'vitest';

import type { Reading, State } from '../../../__tests__/step-reference/types';
import type { FieldReading } from '../../types/solvedState';

/**
 * Compare the selected output settings and the previous commit's exit controls.
 * @param field - Field observed in the operation's published endpoint
 * @param reading - Reference observation at this address
 * @param baseline - Reference baseline holding departure settings by lifetime, when comparing a commit
 */
export function compareSelectedSettings(
  field: FieldReading,
  reading: Reading,
  baseline?: State,
): void {
  const path = field.context.dataPath;
  expect(
    [
      field.settings?.projection.omitEmpty ?? true,
      field.settings?.projection.omitTrailingEmpty ?? false,
    ],
    path + ' projection settings',
  ).toStrictEqual([
    reading.omitEmpty ?? true,
    reading.omitTrailingEmpty ?? false,
  ]);
  if (!baseline) return;
  const actual = field.departure;
  const expected = baseline.departureSettings?.get(reading.instance);
  expect(
    [
      actual.hasOwnSetting,
      actual.inactiveValue,
      typeof actual.unsetOnInactive === 'object'
        ? actual.unsetOnInactive.dependencies
        : actual.unsetOnInactive,
    ],
    path + ' departure settings',
  ).toStrictEqual([
    expected !== undefined,
    expected?.inactiveValue,
    typeof expected?.unsetOnInactive === 'object'
      ? expected.unsetOnInactive.paths
      : expected?.unsetOnInactive,
  ]);
}
