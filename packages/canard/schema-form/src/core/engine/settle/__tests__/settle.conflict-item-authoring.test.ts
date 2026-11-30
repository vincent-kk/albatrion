import { expect, it } from 'vitest';

import { FormErrorCode } from '@/schema-form/errors';

import { createTestTree } from '../../__tests__/fixtures/createTestTree';
import { writeSettlementFixture } from '../../__tests__/fixtures/writeSettlementFixture';
import { step } from '../../__tests__/step-reference/step';
import { blueprint } from '../../blueprint/blueprint';
import { FieldNodeWriteKind, WriteOption } from '../../types/value';
import { settleFieldNodeMount } from '../entries';

it('rejects the same ungated type conflict at a named field and an array position', () => {
  for (const { schema, value, path } of [
    {
      schema: {
        type: 'object',
        properties: { text: { type: 'string', allOf: [{ type: 'number' }] } },
      },
      value: { text: '7' },
      path: '/text',
    },
    {
      schema: {
        type: 'array',
        prefixItems: [{ type: 'string' }],
        allOf: [{ items: { type: 'number' } }],
      },
      value: ['7'],
      path: '/0',
    },
  ]) {
    expect(() => blueprint(schema), path).toThrow(
      expect.objectContaining({ code: FormErrorCode.AllOfTypeRedefinition }),
    );
    const reference = step(schema, undefined, { kind: 'load', value });
    expect(reference.readings.get(path)).toMatchObject({
      types: ['string'],
      hasTypeConflict: true,
      output: '7',
    });
  }
});

it('builds a gated item conjunction and reports a conflict only when selected', () => {
  const schema = {
    type: 'object',
    properties: {
      enabled: { type: 'boolean' },
      list: {
        type: 'array',
        prefixItems: [{ type: 'string' }],
        allOf: [
          { controls: { active: '../enabled' }, items: { type: 'number' } },
        ],
      },
    },
  };
  const { root } = createTestTree(schema);
  const value = { enabled: false, list: ['7'] };
  const loaded = step(schema, undefined, { kind: 'load', value });
  settleFieldNodeMount(root, value, WriteOption.Overwrite);
  expect(root.__outputValue__).toEqual(loaded.readings.get('')?.output);
  expect(root.runtime.diagnostics.status).toBe('stable');

  const reference = step(schema, loaded.state, {
    path: '/enabled',
    value: true,
  });
  expect(() =>
    writeSettlementFixture(
      root.__childrenByName__!.enabled,
      true,
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    ),
  ).toThrow('Active declarations conflict at /list/0');
  const item = root.__childrenByName__!.list.__childrenByName__!['0'];
  expect(item.__schema__.hasTypeConflict).toBe(
    reference.readings.get('/list/0')?.hasTypeConflict,
  );
  expect(root.__outputValue__).toEqual(reference.readings.get('')?.output);
  expect(root.runtime.diagnostics).toMatchObject({
    status: 'degraded',
    cause: 'sharedConflict',
  });
});
