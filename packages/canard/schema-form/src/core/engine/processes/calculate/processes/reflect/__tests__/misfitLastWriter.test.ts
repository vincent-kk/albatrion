import { expect, it } from 'vitest';

import { createTestTree } from '../../../../../__tests__/fixtures/createTestTree';
import { writeSettlementFixture } from '../../../../../__tests__/fixtures/writeSettlementFixture';
import { FieldNodeWriteKind, WriteOption } from '../../../../../foundations/types/value';

/** A box whose default fills a fitting quantity and whose own handler then injects a misfitting one. */
const SCHEMA = {
  type: 'object',
  properties: {
    show: { type: 'boolean' },
    box: {
      type: 'object',
      default: { qty: 0 },
      properties: { qty: { type: 'number' } },
      controls: {
        active: '../show === true',
        injectTo: () => ({ './qty': 'bad' }),
      },
    },
  },
} as const;

it('names the injection that wrote a misfit last, not the ancestor default it overrode', () => {
  const { root } = createTestTree(SCHEMA);
  writeSettlementFixture(
    root,
    { show: false },
    FieldNodeWriteKind.CallerReplace,
    WriteOption.Overwrite,
  );
  writeSettlementFixture(
    root.__childrenByName__!.show,
    true,
    FieldNodeWriteKind.Input,
    WriteOption.Overwrite,
  );
  expect(root.__childrenByName__!.box.__childrenByName__!.qty.source).toBe(
    'bad',
  );
  expect([...root.runtime.misfitPaths]).toEqual(['/box/qty']);
  expect(root.runtime.misfitRecords).toHaveLength(1);
  expect(root.runtime.misfitRecords?.[0]).toMatchObject({ path: '/box/qty' });
  expect(root.runtime.misfitRecords?.[0]?.source).not.toBe('fill');
});
