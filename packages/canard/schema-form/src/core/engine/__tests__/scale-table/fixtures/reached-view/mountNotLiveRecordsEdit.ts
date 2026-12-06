import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import type { AuthoredSchema } from '../../../../types/jsonSchema';
import { ValidationMode } from '../../../../types/state';
import type { ReachedViewEdit } from './ReachedViewEdit';
import type { ReachedViewScenario } from './ReachedViewScenario';

/**
 * Mount records whose containers are not live and measure one write to the root scalar `s`.
 * `inactive-records` gates the object `rows` holding the records, and the record at the
 * middle ordinal carries a gate reading `s`; `gated-inner-records` holds the records in a
 * live array and gates an inner object holding values in every record.
 * @param width - Number of installed records
 * @param scenario - Which container is not live
 * @returns Mounted root after one warming write, the measured edit and its expected output.
 */
export function mountNotLiveRecordsEdit(
  width: number,
  scenario: Extract<ReachedViewScenario, 'inactive-records' | 'gated-inner-records'>,
): ReachedViewEdit {
  const index = Math.floor(width / 2);
  const value = (ordinal: number) => ({ value: 1, g: false, inner: { k: 'k' + ordinal, m: [ordinal, 1] } });
  const gatedRecord: AuthoredSchema = {
    type: 'object',
    properties: {
      value: { type: 'number' },
      g: { type: 'boolean' },
      inner: {
        type: 'object',
        controls: { active: '../g === true' },
        properties: { k: { type: 'string' }, m: { type: 'array', items: { type: 'number' } } },
      },
    },
  };
  const rows: AuthoredSchema = scenario === 'inactive-records'
    ? {
        type: 'object',
        controls: { active: '../on === true' },
        properties: Object.fromEntries(Array.from({ length: width }, (_, ordinal) => ['r' + ordinal, {
          type: 'object',
          ...(ordinal === index && { controls: { active: '../../s === "z"' } }),
          properties: { value: { type: 'number' }, kept: { type: 'string' } },
        } satisfies AuthoredSchema])),
      }
    : { type: 'array', items: gatedRecord };
  const supplied = scenario === 'inactive-records'
    ? Object.fromEntries(Array.from({ length: width }, (_, ordinal) => ['r' + ordinal, { value: 1, kept: 'k' + ordinal }]))
    : Array.from({ length: width }, (_, ordinal) => value(ordinal));
  const root = nodeFromJSONSchema({
    jsonSchema: { type: 'object', properties: { on: { type: 'boolean' }, s: { type: 'string' }, rows } },
    defaultValue: { on: false, s: 's', rows: supplied },
    validationMode: ValidationMode.None,
  });
  const warm = root.find('/s');
  if (!warm) throw new Error('Missing the mounted not-live trial scalar');
  warm.setValue('w0');
  const installed = root.outputValue;
  if (typeof installed !== 'object' || installed === null)
    throw new Error('Missing the installed not-live trial output');
  return {
    root,
    path: ['s'],
    // A field that is not live receives a new provisional lifetime in every Solve,
    // so the write reaches each container that is not live as well as `s`.
    reached: scenario === 'inactive-records'
      ? [['s'], ['rows']]
      : [['s'], ...Array.from({ length: width }, (_, ordinal) => ['rows', ordinal, 'inner'])],
    value: 'z',
    expected: { ...installed, s: 'z' },
  };
}
