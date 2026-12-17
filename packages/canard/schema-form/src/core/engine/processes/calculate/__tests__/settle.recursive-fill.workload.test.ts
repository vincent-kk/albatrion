import { describe, expect, it } from 'vitest';
import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/foundations/types/value';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { writeSettlementFixture as writeFieldNode } from '../../../__tests__/fixtures/writeSettlementFixture';

// filid:contract settle-recursive-fill
describe('92C-01 원본 없는 재귀 사슬', () => {

  it('객체 D 안의 배열 재귀도 같은 오류와 진단으로 끊는다', () => {
    const { root } = createTestTree({
      type: 'object',
      default: { rows: [{}] },
      properties: { rows: { $ref: '#/$defs/Rows' } },
      $defs: {
        Rows: {
          type: 'array',
          default: [{}],
          items: {
            type: 'object',
            properties: { next: { $ref: '#/$defs/Rows' } },
          },
        },
      },
    });
    expect(() =>
      writeFieldNode(
        root,
        undefined,
        FieldNodeWriteKind.Load,
        WriteOption.Overwrite,
      ),
    ).toThrow(
      expect.objectContaining({
        code: 'SCHEMA_FORM_ERROR.BUDGET_EXCEEDED',
        details: expect.objectContaining({
          cause: 'lineage',
          phase: 'default',
          declarations: [
            {
              path: '/rows' + '/0/next'.repeat(65),
              schemaPath: '#/$defs/Rows/default',
            },
          ],
        }),
      }),
    );
    expect(root.runtime.diagnostics).toMatchObject({
      status: 'degraded',
      cause: 'budget',
      exceededBudget: 'default',
    });
    expect(root.runtime.diagnostics).not.toHaveProperty('iterations');
  });
});

describe('92C-03 첫 평가와 게이트 뒤집힘의 라운드', () => {

  it('이미 평가한 게이트의 사슬이 전이 상한을 넘으면 BUDGET_EXCEEDED로 끝난다', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        allow: { type: 'boolean' },
        rows: { type: 'array', default: [{}], items: { $ref: '#/$defs/Item' } },
      },
      $defs: {
        Item: {
          type: 'object',
          properties: {
            enabled: { type: 'boolean', default: true },
            next: {
              type: 'array',
              default: [{}],
              items: { $ref: '#/$defs/Item' },
              controls: { active: '../enabled === true' },
            },
            distant: {
              type: 'boolean',
              controls: {
                active: `${'../'.repeat(20)}allow === true`,
              },
            },
          },
        },
      },
    });
    expect(() =>
      writeFieldNode(
        root,
        { allow: true },
        FieldNodeWriteKind.Load,
        WriteOption.Overwrite,
      ),
    ).toThrow(
      expect.objectContaining({ code: 'SCHEMA_FORM_ERROR.BUDGET_EXCEEDED' }),
    );
    expect(root.runtime.diagnostics).toMatchObject({
      status: 'degraded',
      cause: 'budget',
      exceededBudget: 'default',
    });
    expect(root.runtime.diagnostics).not.toHaveProperty('iterations');
  });
});
