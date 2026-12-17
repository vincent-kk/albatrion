import { describe, expect, it } from 'vitest';

import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/foundations/types/value';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { sameValue } from '../../../foundations/utils/compute/sameValue';
import { writeSettlementFixture as writeFieldNode } from '../../../__tests__/fixtures/writeSettlementFixture';

// filid:contract settle-derive-same-value
describe('settle value equivalence', () => {
  it('18C-50 sameValue compares nested plain values and SameValueZero primitives', () => {
    expect(sameValue(NaN, NaN)).toBe(true);
    expect(sameValue(-0, 0)).toBe(true);
    expect(sameValue([{ value: 1 }], [{ value: 1 }])).toBe(true);
    expect(sameValue([{ value: 1 }], [{ value: 2 }])).toBe(false);
    expect(sameValue({ a: 1, b: 2 }, { b: 2, a: 1 })).toBe(false);
    expect(sameValue(new Date(0), new Date(0))).toBe(false);
  });

  it('TEST-071 keeps a reference-equal element out of deep comparison', () => {
    let visits = 0;
    const shared = new Proxy(
      { nested: { value: 1 } },
      {
        ownKeys(target) {
          visits++;
          return Reflect.ownKeys(target);
        },
        get(target, key, receiver) {
          visits++;
          return Reflect.get(target, key, receiver);
        },
      },
    );
    expect(sameValue([shared, 1], [shared, 2])).toBe(false);
    expect(visits).toBe(0);
  });

  it('18C-50 keeps an equal terminal source reference at the write boundary', () => {
    const { root } = createTestTree({ type: 'string' });
    const first = { nested: { value: 1 } };
    writeFieldNode(
      root,
      first,
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    const published = root.source;
    writeFieldNode(
      root,
      { nested: { value: 1 } },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(root.source).toEqual(first);
    expect(root.source).toBe(published);
  });
});
