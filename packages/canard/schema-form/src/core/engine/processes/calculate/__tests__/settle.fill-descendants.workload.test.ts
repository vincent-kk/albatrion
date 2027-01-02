import { describe, expect, it } from 'vitest';

import { loadGeneric } from './fixtures/settle.fill-descendants.setup';

// filid:contract settle-array-fill-descendants
describe('90C-01 같은 전이 라운드의 호스트 채움 자손', () => {

  it('BLUEPRINT-030 자동 기본값이 같은 재귀 배열을 다시 낳으면 정착 오류로 끊는다', () => {
    expect(() =>
      loadGeneric({
        type: 'array',
        default: [{}],
        items: {
          type: 'object',
          properties: { next: { $ref: '#' } },
        },
      }),
    ).toThrow(
      expect.objectContaining({
        code: 'SCHEMA_FORM_ERROR.BUDGET_EXCEEDED',
      }),
    );
  });
});
