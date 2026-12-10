import { describe, expect, it } from 'vitest';

import { loadGeneric, itemSchema } from './fixtures/settle.fill-descendants.setup';

// filid:contract settle-array-fill-descendants
describe('90C-01 같은 전이 라운드의 호스트 채움 자손', () => {
  it.each([1, 1000])(
    '배열 D의 %i개 아이템은 명시 원본을 보존하고 없는 자손을 채운다',
    (count) => {
      const defaults = Array.from({ length: count }, (_, value) => ({ value }));
      const root = loadGeneric({
        type: 'array',
        default: defaults,
        items: itemSchema,
      });
      expect(root.__outputValue__).toEqual(
        defaults.map(({ value }) => ({
          value,
          label: 'item',
          priority: 'control',
        })),
      );
      expect(root.runtime.diagnostics).toEqual({ status: 'stable' });
      expect(root.runtime.commitNumber).toBe(1);
      expect(defaults).toEqual(
        Array.from({ length: count }, (_, value) => ({ value })),
      );
    },
  );
});
