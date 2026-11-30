import { expect, it } from 'vitest';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { writeSettlementFixture } from '../../../__tests__/fixtures/writeSettlementFixture';
import { FieldNodeWriteKind, WriteOption } from '../../../types/value';
import { dispatchMount, dispatchSetValue } from '../../../write';
import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';

/** Scalar alternatives of the held field, alone and beside container alternatives that give the address a split layout. */
const HELD_FIELDS = {
  scalar: { type: ['string', 'number'] },
  'split layout': {
    type: ['object', 'array', 'string', 'number'],
    properties: { x: { type: 'number' } },
    items: { type: 'number' },
  },
} as const;

it('judges a recursively written source as interpreted even when the raw text is unchanged', () => {
  const { root } = createDispatchTree({
    type: 'object',
    properties: { enabled: { type: 'boolean' }, v: HELD_FIELDS.scalar },
    allOf: [
      {
        controls: { active: './enabled === true' },
        properties: { v: { type: 'number' } },
      },
    ],
  });
  dispatchMount(root, { enabled: false, v: '7' });
  dispatchSetValue(root, { enabled: true, v: '7' });
  const v = root.__childrenByName__!.v;
  expect(v.source).toBe('7');
  expect(v.__value__).toBe(7);
  expect(root.runtime.misfitPaths.has('/v')).toBe(false);
});

it.each(Object.keys(HELD_FIELDS) as (keyof typeof HELD_FIELDS)[])(
  'reports a held string a gate narrows to number as a misfit with source gate (%s)',
  (kind) => {
    const { root } = createTestTree({
      type: 'object',
      properties: { enabled: { type: 'boolean' }, v: HELD_FIELDS[kind] },
      if: { properties: { enabled: { const: true } }, required: ['enabled'] },
      then: { properties: { v: { type: 'number' } } },
    });
    writeSettlementFixture(
      root,
      { enabled: false, v: '7' },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(root.runtime.misfitPaths.size).toBe(0);
    writeSettlementFixture(
      root.__childrenByName__!.enabled,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    const v = root.__childrenByName__!.v;
    expect(v.__value__).toBe(7);
    expect(v.source).toBe('7');
    expect([...root.runtime.misfitPaths]).toEqual(['/v']);
    expect(root.runtime.misfitRecords?.[0]).toMatchObject({
      path: '/v',
      source: 'gate',
      expected: { effective: ['number'] },
    });
  },
);
