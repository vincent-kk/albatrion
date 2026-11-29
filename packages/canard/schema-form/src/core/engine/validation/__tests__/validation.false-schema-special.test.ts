import { assert, expect, it } from 'vitest';

import { readFieldNodeErrors } from '../utils/read/readFieldNodeErrors';
import { routeValidationIssues } from '../utils/route/routeValidationIssues';
import { runFieldNodeValidation } from '../utils/run/runFieldNodeValidation';
import { createRoutingTree } from './fixtures/createRoutingTree';
import { expectFalseSchemaPlacement } from './fixtures/expectFalseSchemaPlacement';
import { referenceScopeValidators } from './fixtures/routeOracle/referenceScopeValidators';

/** Configurations whose dialect accepts boolean schemas. */
const validators = referenceScopeValidators.filter(
  ({ name }) => !name.startsWith('ajv6-draft-04'),
);

it.each(
  referenceScopeValidators.filter(({ dialect }) => dialect === '2020-12'),
)(
  'keeps native tuple overflow in the array host’s errors under $name',
  async (config) => {
    const value = { list: ['ok', 'extra'] };
    const root = createRoutingTree({
      jsonSchema: {
        type: 'object',
        properties: {
          list: {
            type: 'array',
            prefixItems: [{ type: 'string' }],
            items: false,
          },
        },
      },
      defaultValue: value,
      validator: config.create(),
    });
    expect(root.__outputValue__).toEqual(value);
    const list = root.children?.find(({ path }) => path === '/list');
    assert.isDefined(list);
    expect(list.children?.map(({ path }) => path)).toEqual(['/list/0']);

    const issues = await runFieldNodeValidation(root);
    assert.isNotNull(issues);
    assert.isDefined(issues);
    expect(
      issues.map(({ keyword, dataPath, rejectedKey, details }) => [
        keyword,
        dataPath,
        rejectedKey,
        details,
      ]),
    ).toEqual([['items', '/list', undefined, { limit: 1 }]]);
    routeValidationIssues([root], issues);
    expect(readFieldNodeErrors(list)).toEqual(issues);
    expect(readFieldNodeErrors(root)).toEqual([]);
    expect(list.nestedValueErrors ?? []).toEqual([]);
  },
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
