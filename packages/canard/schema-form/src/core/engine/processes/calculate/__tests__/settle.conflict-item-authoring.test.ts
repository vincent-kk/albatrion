import { expect, it } from 'vitest';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { writeSettlementFixture } from '../../../__tests__/fixtures/writeSettlementFixture';
import { restateTypeConflicts } from '../../../__tests__/fixtures/restateTypeConflicts';
import { step } from '../../../__tests__/step-reference/step';
import { FieldNodeWriteKind, WriteOption } from '../../../foundations/types/value';
import { settleFieldNodeMount } from '../processes/translate';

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
  settleFieldNodeMount(root, value);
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
  expect(root.__outputValue__).toEqual(
    restateTypeConflicts(reference.readings).get('')?.output,
  );
  expect(root.runtime.diagnostics).toMatchObject({
    status: 'degraded',
    cause: 'sharedConflict',
  });
});
