import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/foundations/types/value';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import * as records from '../../../structures/record';
import { settleFieldNodeItems } from '../processes/translate';
import { writeSettlementFixture } from '../../../__tests__/fixtures/writeSettlementFixture';

afterEach(() => vi.restoreAllMocks());

// filid:contract settle-array-selection-reuse
describe('static array selection matches the full route', () => {

  it('eliminates every retained item selection body and leaves dirty tail computation intact', () => {
    const { root, visits } = createTestTree({
      type: 'array',
      items: {
        type: 'object',
        properties: { value: { type: 'number' } },
      },
    });
    writeSettlementFixture(
      root,
      Array.from({ length: 100 }, (_, value) => ({ value })),
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    const prefix = [...(root.children ?? [])];
    const capture = vi.spyOn(records, 'captureFieldNodeChange');
    visits.length = 0;
    settleFieldNodeItems(root, { kind: 'push', value: { value: 100 } });
    for (const child of prefix) {
      expect(
        capture.mock.calls.filter(
          ([node, field]) => node === child && field === 'isActive',
        ),
      ).toHaveLength(0);
      expect(visits.filter((path) => path === child.path)).toHaveLength(0);
      expect(root.__childrenByName__![child.name]).toBe(child);
    }
    expect(visits.filter((path) => /^select:\/\d+$/.test(path))).toHaveLength(
      0,
    );
    expect(visits.filter((path) => path === '/100')).toHaveLength(1);
    expect(visits.filter((path) => path === '/100/value')).toHaveLength(1);
    capture.mockClear();
    visits.length = 0;
    settleFieldNodeItems(root, { kind: 'remove', index: 100 });
    expect(
      capture.mock.calls.filter(
        ([node, field]) =>
          prefix.some((child) => child === node) && field === 'isActive',
      ),
    ).toHaveLength(0);
    expect(
      visits.filter((path) => prefix.some((child) => child.path === path)),
    ).toHaveLength(0);
    expect(visits.filter((path) => /^select:\/\d+$/.test(path))).toHaveLength(
      0,
    );
    expect(root.children).toEqual(prefix);
  });
});
