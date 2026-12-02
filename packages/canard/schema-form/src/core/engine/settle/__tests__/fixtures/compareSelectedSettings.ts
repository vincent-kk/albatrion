import { expect } from 'vitest';

import type { Reading, State } from '../../../__tests__/step-reference/types';
import type { FieldReading } from '../../types/solvedState';

/**
 * Compare the selected output settings and the previous commit's exit controls.
 * @param field - Field observed in the operation's published endpoint
 * @param reading - Reference observation at this address
 * @param state - Reference state holding departure settings by lifetime
 */
export function compareSelectedSettings(
  field: FieldReading,
  reading: Reading,
  state: State,
): void {
  const path = field.context.dataPath;
  expect(
    [
      field.settings?.projection.omitEmpty,
      field.settings?.projection.omitTrailingEmpty,
    ],
    path + ' projection settings',
  ).toStrictEqual([reading.omitEmpty ?? true, reading.omitTrailingEmpty ?? false]);
  if (state.committed.get(path) !== reading) return;
  const actual = field.departure;
  const expected = state.departureSettings?.get(reading.instance);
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
