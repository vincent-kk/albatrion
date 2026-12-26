import { it } from 'vitest';

import { expectFalseSchemaPlacement } from './fixtures/expectFalseSchemaPlacement';
import { referenceScopeValidators } from './fixtures/routeOracle/referenceScopeValidators';

/** Configurations whose dialect accepts boolean schemas. */
const validators = referenceScopeValidators.filter(
  ({ name }) => !name.startsWith('ajv6-draft-04'),
);

it.each(validators)(
  'shows false schema issues one token below a branch in that branch’s own errors under $name',
  async (config) => {
    await expectFalseSchemaPlacement(config, {
      name: 'items false with a loaded value',
      schema: { type: 'array', items: false },
      value: ['bad'],
      dataPath: '/0',
      owner: '',
    });
    await expectFalseSchemaPlacement(config, {
      name: 'false property without a field',
      schema: {
        type: 'object',
        properties: { known: { type: 'string' } },
        allOf: [{ properties: { x: false } }],
      },
      mountSchema: {
        type: 'object',
        properties: { known: { type: 'string' } },
      },
      value: { known: 'ok', x: 'bad' },
      dataPath: '/x',
      owner: '',
    });
    await expectFalseSchemaPlacement(config, {
      name: 'false pattern property',
      schema: {
        type: 'object',
        properties: {
          box: { type: 'object', patternProperties: { '^x': false } },
        },
      },
      value: { box: { x: 'bad' } },
      dataPath: '/box/x',
      owner: '/box',
    });
  },
);

it.each(validators)(
  'shows the forbidden index of a position without a field in the emitted array under $name',
  async (config) => {
    await expectFalseSchemaPlacement(config, {
      name: 'forbidden position covered by an untaken then',
      schema: {
        type: 'object',
        properties: {
          mode: { type: 'string' },
          x: { type: 'string', controls: { active: "../mode === 'a'" } },
          list: { type: 'array' },
        },
        patternProperties: { '^x$': false },
        if: { properties: { mode: { const: 'a' } } },
        then: {
          properties: { list: { type: 'array', items: { type: 'string' } } },
        },
        else: { properties: { list: { type: 'array', items: false } } },
      },
      value: { mode: 'b', x: 'bad', list: ['bad'] },
      emitted: { mode: 'b', list: ['bad'] },
      dataPath: '/list/0',
      owner: '/list',
    });
  },
);

it.each(validators)(
  'keeps a false schema issue deeper in an undefined value in the nearest unbound error list under $name',
  async (config) => {
    await expectFalseSchemaPlacement(config, {
      name: 'reference below two additional property values',
      schema: {
        type: 'object',
        additionalProperties: {
          type: 'object',
          additionalProperties: { $ref: '#/definitions/no' },
        },
        definitions: { no: false },
      },
      value: { extra: { inner: 'bad' } },
      dataPath: '/extra/inner',
      owner: '',
      unbound: true,
    });
    await expectFalseSchemaPlacement(config, {
      name: 'false items below an additional property value',
      schema: {
        type: 'object',
        additionalProperties: { type: 'array', items: false },
      },
      value: { extra: ['bad'] },
      dataPath: '/extra/0',
      owner: '',
      unbound: true,
    });
  },
);
