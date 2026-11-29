import { it } from 'vitest';

import { expectFalseSchemaPlacement } from './fixtures/expectFalseSchemaPlacement';
import { referenceScopeValidators } from './fixtures/routeOracle/referenceScopeValidators';

/** Configurations whose dialect accepts boolean schemas. */
const validators = referenceScopeValidators.filter(
  ({ name }) => !name.startsWith('ajv6-draft-04'),
);

it.each(validators)(
  'keeps the root false schema issue at the root under $name',
  async (config) => {
    await expectFalseSchemaPlacement(config, {
      name: 'false root',
      schema: { type: 'string', allOf: [false] },
      value: 'bad',
      dataPath: '',
      owner: '',
    });
  },
);

it.each(validators)(
  'hides a false schema issue from an unselected branch under $name',
  async (config) => {
    await expectFalseSchemaPlacement(config, {
      name: 'unselected false property',
      schema: {
        type: 'object',
        controls: { discriminator: 'kind' },
        properties: { kind: { type: 'string' }, x: { type: 'string' } },
        oneOf: [
          { properties: { kind: { const: 'a' }, x: { minLength: 5 } } },
          { properties: { kind: { const: 'b' }, x: false } },
        ],
      },
      value: { kind: 'a', x: 'bad' },
      dataPath: '/x',
      owner: null,
    });
  },
);

it.each(validators)(
  'keeps propertyNames false at the host with the rejected key under $name',
  async (config) => {
    await expectFalseSchemaPlacement(config, {
      name: 'propertyNames false',
      schema: {
        type: 'object',
        properties: {
          box: {
            type: 'object',
            properties: { x: { type: 'string' } },
            propertyNames: false,
          },
        },
      },
      value: { box: { x: 'bad' } },
      dataPath: '/box',
      owner: '/box',
      rejectedKey: 'x',
    });
  },
);
