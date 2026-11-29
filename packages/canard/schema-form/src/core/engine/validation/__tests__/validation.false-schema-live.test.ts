import { it } from 'vitest';

import { expectFalseSchemaPlacement } from './fixtures/expectFalseSchemaPlacement';
import { referenceScopeValidators } from './fixtures/routeOracle/referenceScopeValidators';

/** Configurations whose dialect accepts boolean schemas. */
const validators = referenceScopeValidators.filter(
  ({ name }) => !name.startsWith('ajv6-draft-04'),
);

/** Field shape used alongside constraints that reject its value. */
const stringField = { type: 'string' };

it.each(validators)(
  'keeps false schema issues at live fields under $name',
  async (config) => {
    await expectFalseSchemaPlacement(config, {
      name: 'properties in allOf',
      schema: {
        type: 'object',
        properties: { x: stringField },
        allOf: [{ properties: { x: false } }],
      },
      value: { x: 'bad' },
      dataPath: '/x',
      owner: '/x',
    });
    await expectFalseSchemaPlacement(config, {
      name: 'reference at an ordinary definition',
      schema: {
        type: 'object',
        properties: {
          ordinary: { ...stringField, allOf: [{ $ref: '#/definitions/no' }] },
        },
        definitions: { no: false },
      },
      value: { ordinary: 'bad' },
      dataPath: '/ordinary',
      owner: '/ordinary',
    });
    await expectFalseSchemaPlacement(config, {
      name: 'reference at property-shaped location',
      schema: {
        type: 'object',
        properties: {
          x: { ...stringField, allOf: [{ $ref: '#/x-defs/properties/no' }] },
        },
        'x-defs': { properties: { no: false } },
      },
      value: { x: 'bad' },
      dataPath: '/x',
      owner: '/x',
    });
    await expectFalseSchemaPlacement(config, {
      name: 'reference under a non-keyword key',
      schema: {
        type: 'object',
        properties: { x: { ...stringField, allOf: [{ $ref: '#/x-defs/no' }] } },
        'x-defs': { no: false },
      },
      value: { x: 'bad' },
      dataPath: '/x',
      owner: '/x',
    });
    await expectFalseSchemaPlacement(config, {
      name: 'then false on a field',
      schema: {
        type: 'object',
        properties: {
          x: { ...stringField, if: { const: 'bad' }, then: false },
        },
      },
      value: { x: 'bad' },
      dataPath: '/x',
      owner: '/x',
    });
    await expectFalseSchemaPlacement(config, {
      name: 'empty string key',
      schema: {
        type: 'object',
        properties: { '': stringField },
        allOf: [{ properties: { '': false } }],
      },
      value: { '': 'bad' },
      dataPath: '/',
      owner: '/',
    });
  },
);

it.each(validators)(
  'keeps descendant false schema issues at terminal objects under $name',
  async (config) => {
    for (const { name, field } of [
      { name: 'false property', field: false },
      {
        name: 'then false on a property',
        field: { ...stringField, if: { const: 'bad' }, then: false },
      },
    ]) {
      await expectFalseSchemaPlacement(config, {
        name,
        schema: {
          type: 'object',
          properties: {
            box: {
              type: 'object',
              options: { terminal: true },
              properties: { x: field },
            },
          },
        },
        value: { box: { x: 'bad' } },
        dataPath: '/box/x',
        owner: '/box',
      });
    }
  },
);
