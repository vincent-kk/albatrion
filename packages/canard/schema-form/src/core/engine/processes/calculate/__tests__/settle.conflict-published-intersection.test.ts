import { expect, it } from 'vitest';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { writeSettlementFixture } from '../../../__tests__/fixtures/writeSettlementFixture';
import { step } from '../../../__tests__/step-reference/step';
import {
  FieldNodeWriteKind,
  WriteOption,
} from '../../../foundations/types/value';
import { settleFieldNodeMount } from '../processes/translate';

it('publishes the type intersection of compatible alternatives at a named field', () => {
  const schema = {
    type: 'object',
    properties: { a: { type: 'boolean' }, b: { type: 'boolean' } },
    allOf: [
      {
        controls: { active: './a' },
        properties: { shared: { type: ['string', 'number'] } },
      },
      {
        controls: { active: './b' },
        properties: { shared: { type: ['string', 'boolean'] } },
      },
    ],
  };
  const value = { a: true, b: false, shared: 'held' };
  const { root } = createTestTree(schema);
  let reference = step(schema, undefined, { kind: 'load', value });
  settleFieldNodeMount(root, value);
  const shared = root.__childrenByName__!.shared;
  compare();

  for (const [key, value] of [
    ['b', true],
    ['a', false],
    ['a', true],
  ] as const) {
    writeSettlementFixture(
      root.__childrenByName__![key],
      value,
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    reference = step(schema, reference.state, { path: '/' + key, value });
    compare();
  }

  /** Check the node's public effective schema, live identity and output at each boundary. */
  function compare() {
    expect
      .soft(root.__outputValue__)
      .toEqual(reference.readings.get('')?.output);
    expect.soft(root.__childrenByName__!.shared).toBe(shared);
    const { schema, hasTypeConflict } = shared.__schema__;
    expect.soft(hasTypeConflict).toBe(false);
    expect
      .soft(typeof schema === 'object' ? [schema.type].flat() : schema)
      .toEqual(reference.readings.get('/shared')?.types);
  }
});

it('publishes the type intersection of the item declarations that reach an array position', () => {
  const schema = {
    type: 'object',
    properties: {
      a: { type: 'boolean' },
      b: { type: 'boolean' },
      list: {
        type: 'array',
        allOf: [
          { controls: { active: '../a' }, items: { type: ['string', 'null'] } },
          {
            controls: { active: '../b' },
            items: { type: ['string', 'number'] },
          },
        ],
      },
    },
  };
  const value = { a: true, b: false, list: ['held'] };
  const { root } = createTestTree(schema);
  let reference = step(schema, undefined, { kind: 'load', value });
  settleFieldNodeMount(root, value);
  const gates = { a: true, b: false };
  compare();

  for (const [key, value] of [
    ['b', true],
    ['a', false],
    ['a', true],
  ] as const) {
    writeSettlementFixture(
      root.__childrenByName__![key],
      value,
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    reference = step(schema, reference.state, { path: '/' + key, value });
    gates[key] = value;
    compare();
  }

  /** Check the position's public effective schema and the output at each boundary. */
  function compare() {
    // An item that stays active and accepts its source under both type lists keeps it.
    expect.soft(root.__outputValue__).toEqual({ ...gates, list: ['held'] });
    const item = root.__childrenByName__!.list.__childrenByName__!['0'];
    const { schema, hasTypeConflict } = item.__schema__;
    expect.soft(hasTypeConflict).toBe(false);
    const published =
      typeof schema === 'object'
        ? [schema.type, schema.nullable === true ? 'null' : []].flat()
        : schema;
    expect.soft(published).toEqual(reference.readings.get('/list/0')?.types);
  }
});
