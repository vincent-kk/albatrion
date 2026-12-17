import { expect, it } from 'vitest';

import { observeRouting } from './fixtures/routeOracle/observeRouting';
import { routeOracleValidators } from './fixtures/routeOracle/routeOracleValidators';

/**
 * Produce a union where the selected branch resolves `T` relative to an embedded resource.
 * @param isFirstBranchPresent - Whether to keep the unselected branch in the authored schema.
 * @returns A schema whose embedded resource sits outside the schema keyword tree.
 */
const scopedResource = (isFirstBranchPresent: boolean) => ({
  type: 'object',
  controls: { discriminator: 'kind' },
  properties: { kind: { type: 'string' }, v: { type: 'string' } },
  oneOf: [
    ...(isFirstBranchPresent
      ? [{ properties: { kind: { const: 'x' }, v: { $ref: '#/x-defs/P' } } }]
      : []),
    { properties: { kind: { const: 'y' }, v: { $ref: '#/x-defs/R' } } },
  ],
  'x-defs': {
    P: { pattern: '^y' },
    T: { const: 'abc' },
    R: {
      $id: 'https://route-oracle.invalid/embedded',
      allOf: [{ $ref: '#/x-defs/T' }],
      'x-defs': { T: { pattern: '^y' } },
    },
  },
});

it.each(routeOracleValidators)(
  'shows the selected branch pattern issue inside an embedded resource outside the keyword tree under $name',
  async (config) => {
    const observation = await observeRouting(
      scopedResource(true),
      { kind: 'y', v: 'abc' },
      config,
      undefined,
      scopedResource(false),
    );
    expect(observation.truth).toContain('/v pattern {"pattern":"^y"}');
    expect(observation.shown).toContain('/v pattern {"pattern":"^y"}');
    expect(observation.routing).not.toBe('false drop');
  },
);

/**
 * Produce a union with a registered resource enclosing an extension that holds a reference.
 * @param isFirstBranchPresent - Whether to keep the unselected decoy branch.
 * @returns Authored or specialised schema with distinct patterns that share a separately compiled location.
 */
const holderUnderExtension = (isFirstBranchPresent: boolean) => ({
  type: 'object',
  controls: { discriminator: 'kind' },
  properties: { kind: { type: 'string' }, v: { type: 'string' } },
  oneOf: [
    ...(isFirstBranchPresent
      ? [
          {
            properties: {
              kind: { const: 'x' },
              v: { $ref: '#/definitions/P' },
            },
          },
        ]
      : []),
    { properties: { kind: { const: 'y' }, v: { $ref: '#/definitions/R' } } },
  ],
  definitions: {
    P: { pattern: '^x' },
    T: { const: 'abc' },
    R: {
      $id: 'https://route-oracle.invalid/indexed-parent',
      allOf: [{ $ref: '#/x-holder' }],
      'x-holder': { allOf: [{ $ref: '#/definitions/T' }] },
      definitions: { T: { pattern: '^y' } },
    },
  },
});

it.each(routeOracleValidators)(
  'routes the resource issue through an extension holder under $name',
  async (config) => {
    const observation = await observeRouting(
      holderUnderExtension(true),
      { kind: 'y', v: 'abc' },
      config,
      undefined,
      holderUnderExtension(false),
    );
    expect(observation.truth).toEqual([
      ' oneOf {"passingSchemas":null}',
      '/v pattern {"pattern":"^y"}',
    ]);
    expect(observation.shown).toEqual(
      config.name.endsWith('-separate')
        ? [
            ' oneOf {"passingSchemas":null}',
            '/v pattern {"pattern":"^x"}',
            '/v pattern {"pattern":"^y"}',
          ]
        : observation.truth,
    );
  },
);
