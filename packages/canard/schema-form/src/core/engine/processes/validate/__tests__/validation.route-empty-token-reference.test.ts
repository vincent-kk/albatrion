import { expect, it } from 'vitest';

import { observeRouting } from './fixtures/routeOracle/observeRouting';
import { routeOracleValidators } from './fixtures/routeOracle/routeOracleValidators';

/**
 * Root union whose property `p` refers to `#/`, which the form resolves to the member named by
 * the empty string; the second branch applies the root at `p` through `#`.
 * @param isBranchKept - Whether the second branch is present; without it the schema is the hand truth.
 * @returns A fresh schema.
 */
const rootSlashHost = (isBranchKept: boolean) => ({
  type: 'object',
  controls: { discriminator: 'kind' },
  minProperties: 2,
  properties: { kind: { type: 'string' }, p: { $ref: '#/' } },
  oneOf: [
    { properties: { kind: { const: 'x' } } },
    ...(isBranchKept
      ? [{ properties: { kind: { const: 'y' }, p: { $ref: '#' } } }]
      : []),
  ],
  '': { type: 'object', properties: { kind: { type: 'string' } } },
});

/**
 * Root union whose property `p` refers to `#/definitions/d/`, which the form resolves to the
 * member of `d` named by the empty string; the second branch applies `d` at `p`.
 * @param isBranchKept - Whether the second branch is present; without it the schema is the hand truth.
 * @returns A fresh schema.
 */
const trailingSlashHost = (isBranchKept: boolean) => ({
  type: 'object',
  controls: { discriminator: 'kind' },
  properties: { kind: { type: 'string' }, p: { $ref: '#/definitions/d/' } },
  oneOf: [
    { properties: { kind: { const: 'x' } } },
    ...(isBranchKept
      ? [{ properties: { kind: { const: 'y' }, p: { $ref: '#/definitions/d' } } }]
      : []),
  ],
  definitions: {
    d: { type: 'string', minLength: 5, '': { type: 'string' } },
  },
});

/** The root applied at `p`: AJV 6 and 7 read `#/` as the root. */
const ROOT_AT_P = ['["/p","minProperties",null,"#/minProperties"]'];

/** Issues each configuration writes for `rootSlashHost`; null where the validator refuses `#/`. */
const rootSlashWritten: Readonly<Record<string, readonly string[] | null>> = {
  ajv6: ROOT_AT_P,
  'ajv6-separate': ROOT_AT_P,
  ajv7: ROOT_AT_P,
  'ajv7-separate': ROOT_AT_P,
  ajv8: null,
  'ajv8-separate': null,
  'ajv8-2020': null,
  'ajv8-2020-separate': null,
};

/** Issues each configuration writes for `trailingSlashHost`: AJV 6 applies `d` itself, AJV 7 and 8 its empty-named member. */
const trailingSlashWritten: Readonly<Record<string, readonly string[]>> = {
  ajv6: ['["/p","minLength",null,"#/definitions/d//minLength"]'],
  'ajv6-separate': ['["/p","minLength",null,"#/minLength"]'],
  ajv7: [],
  'ajv7-separate': [],
  ajv8: [],
  'ajv8-separate': [],
  'ajv8-2020': [],
  'ajv8-2020-separate': [],
};

it.each(routeOracleValidators)(
  'shows every truth issue of a document whose reference `#/` a validator reads as the root and the form as the empty-named member under $name',
  async (config) => {
    const observing = observeRouting(
      rootSlashHost(true),
      { kind: 'x', p: { kind: 'x' } },
      config,
      undefined,
      rootSlashHost(false),
    );
    const written = rootSlashWritten[config.name];
    if (written === null) {
      await expect(observing).rejects.toThrow(
        'Whole-schema validation could not be compiled',
      );
      return;
    }
    const observation = await observing;
    expect(observation.written).toEqual(written);
    expect(observation.routing).not.toBe('false drop');
  },
);

it.each(routeOracleValidators)(
  'shows every truth issue of a document whose reference ending in an empty token a validator reads as its parent under $name',
  async (config) => {
    const observation = await observeRouting(
      trailingSlashHost(true),
      { kind: 'x', p: 'v' },
      config,
      undefined,
      trailingSlashHost(false),
    );
    expect(observation.written).toEqual(trailingSlashWritten[config.name]);
    expect(observation.routing).not.toBe('false drop');
  },
);
