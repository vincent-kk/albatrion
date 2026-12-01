import { expect } from 'vitest';

import { hasOwnProperty } from '@winglet/common-utils/lib';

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
  ).toEqual([reading.omitEmpty ?? true, reading.omitTrailingEmpty ?? false]);
  if (state.committed.get(path) !== reading) return;
  const schema = state.committedCallbacks?.schemas.get(path)?.jsonSchema;
  if (typeof schema === 'object' && hasOwnProperty(schema, 'default'))
    expect(field.settings?.default?.value, path + ' selected default').toEqual(
      schema.default,
    );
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
  ).toEqual([
    expected !== undefined,
    expected?.inactiveValue,
    typeof expected?.unsetOnInactive === 'object'
      ? expected.unsetOnInactive.paths
      : expected?.unsetOnInactive,
  ]);
}
