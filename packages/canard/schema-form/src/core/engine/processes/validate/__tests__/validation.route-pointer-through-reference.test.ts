import { expect, it } from 'vitest';

import { observeRouting } from './fixtures/routeOracle/observeRouting';
import { referenceScopeValidators } from './fixtures/routeOracle/referenceScopeValidators';

/**
 * Build a union whose selected pointer crosses a schema with a reference and sibling definitions.
 * @param includeUnselected - Whether to include the decoy branch for full-document validation.
 * @param dialect - Dialect reported by the validator.
 * @returns An authored union or its selected branch alone for the routing oracle.
 */
const createSchema = (
  includeUnselected: boolean,
  dialect: string | undefined,
) => ({
  ...(dialect && { $schema: dialect }),
  type: 'object',
  controls: { discriminator: 'kind' },
  properties: { kind: { type: 'string' }, value: { type: 'string' } },
  oneOf: [
    ...(includeUnselected
      ? [{ properties: { kind: { enum: ['other'] }, value: { minLength: 3 } } }]
      : []),
    {
      properties: {
        kind: { enum: ['selected'] },
        value: { $ref: '#/definitions/A/definitions/T' },
      },
    },
  ],
  definitions: {
    A: {
      $ref: '#/definitions/B',
      definitions: { T: { pattern: '^literal$' } },
    },
    B: { definitions: { T: { pattern: '^redirected$' } } },
  },
});

it.each(referenceScopeValidators)(
  'keeps the unselected field issue when a pointer crosses a reference holder under $name',
  async (config) => {
    const dialect = config.create().dialect;
    const observation = await observeRouting(
      createSchema(true, dialect),
      { kind: 'selected', value: 'a' },
      config,
      undefined,
      createSchema(false, dialect),
    );
    const selected = config.name.startsWith('ajv6') ? 'redirected' : 'literal';
    expect(observation.truth).toEqual([
      ' oneOf {"passingSchemas":null}',
      `/value pattern {"pattern":"^${selected}$"}`,
    ]);
    expect(observation.shown).toEqual([
      ' oneOf {"passingSchemas":null}',
      '/kind enum {"allowedValues":["other"]}',
      '/value minLength {"limit":3}',
      `/value pattern {"pattern":"^${selected}$"}`,
    ]);
  },
);
