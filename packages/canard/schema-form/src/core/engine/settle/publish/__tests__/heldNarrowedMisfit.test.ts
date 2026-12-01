import { expect, it } from 'vitest';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { writeSettlementFixture } from '../../../__tests__/fixtures/writeSettlementFixture';
import { step } from '../../../__tests__/step-reference/step';
import { FieldNodeWriteKind, WriteOption } from '../../../types/value';
import { dispatchMount, dispatchSetValue } from '../../../write';

/** Scalar alternatives of the held field, alone and beside container alternatives that give the address a split layout. */
const HELD_FIELDS = {
  scalar: { type: ['string', 'number'] },
  'split layout': {
    type: ['object', 'array', 'string', 'number'],
    properties: { x: { type: 'number' } },
    items: { type: 'number' },
  },
} as const;

it('marks a held number when a later member narrows its union to text', () => {
  const schema = {
    type: 'object',
    properties: {
      enabled: { type: 'boolean' },
      a: { type: ['string', 'number'] },
    },
    allOf: [
      {
        controls: { active: './enabled' },
        properties: { a: { type: 'string' } },
      },
    ],
  } as const;
  const initial = { enabled: false, a: 0 };
  const { root } = createDispatchTree(schema);
  dispatchMount(root, initial);
  const loaded = step(schema, undefined, { kind: 'load', value: initial });
  expect(root.__outputValue__).toEqual(loaded.readings.get('')?.output);
  expect(root.runtime.misfitPaths.has('/a')).toBe(false);

  dispatchSetValue(root.__childrenByName__!.enabled, true);
  const narrowed = step(schema, loaded.state, {
    path: '/enabled',
    value: true,
  });
  expect(root.__outputValue__).toEqual(narrowed.readings.get('')?.output);
  expect(root.__childrenByName__!.a.source).toBe(0);
  expect(root.runtime.misfitPaths.has('/a')).toBe(true);
  expect(root.runtime.misfitRecords).toContainEqual(
    expect.objectContaining({ path: '/a', source: 'gate' }),
  );
});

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
