import type { AuthoredSchema } from '../../../../types/jsonSchema';
import type { ReplayScene } from './types';

/** Installed opaque values supply identity even when a containing branch is reassembled. */
const date = new Date('2024-01-01T00:00:00Z');
const file = new File(['same bytes'], 'held.txt', { lastModified: 1 });

/**
 * Define a compound read with one optional contribution absent from publication.
 * @param width - Number of installed authored values in the input branch
 * @param opaque - Supply opaque values under the same input
 * @param resultKind - Kind of the derived output while the compound read is identical
 * @returns A form whose formula reads the entire compound address.
 */
export function createCompoundFormulaScene(width: number, opaque: boolean, resultKind: 'object' | 'number' = 'object'): ReplayScene {
  const properties: Record<string, AuthoredSchema> = {
    absent: { type: 'string', options: { omitEmpty: true } },
  };
  const payload: Record<string, unknown> = {};
  for (let ordinal = 0; ordinal < width; ordinal++) {
    const name = `v${ordinal}`;
    properties[name] = { type: 'number' };
    payload[name] = ordinal + 1;
  }
  if (opaque) Object.assign(payload, { date, file });
  const result: AuthoredSchema = resultKind === 'number'
    ? { type: 'number', controls: { derived: '((input) => input.v0)(../payload)' } }
    : {
        type: 'object',
        controls: {
          derived: '((input) => ({ value: input.v0, date: input.date, file: input.file }))(../payload)',
        },
      };
  return {
    schema: {
      type: 'object',
      properties: {
        payload: { type: 'object', properties },
        outside: { type: 'number' },
        result,
      },
    },
    value: { payload, outside: 0 },
    observeFormulaCalls: true,
    operations: [
      { kind: 'write', path: '/outside', value: 1 },
      { kind: 'write', path: '/payload/absent', value: '' },
      { kind: 'write', path: '/outside', value: 2 },
      { kind: 'write', path: '/payload/v0', value: 9 },
    ],
  };
}
