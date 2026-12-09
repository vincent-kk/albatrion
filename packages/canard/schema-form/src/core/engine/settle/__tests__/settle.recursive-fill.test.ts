import { describe, expect, it } from 'vitest';

import type { BlueprintSchema } from '@/schema-form/core/engine/blueprint';
import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/types/value';

import { createTestTree } from '../../__tests__/fixtures/createTestTree';
import { settleFieldNodeItems } from '../entries';
import { writeSettlementFixture as writeFieldNode } from '../../__tests__/fixtures/writeSettlementFixture';
import { runOnStepReference } from './fixtures/runOnStepReference';

/** Mount a fresh tree and load `input` through the settlement entries. */
const loadGeneric = (
  schema: BlueprintSchema,
  input?: unknown,
  option = WriteOption.Overwrite,
) => {
  const { root } = createTestTree(schema);
  writeFieldNode(root, input, FieldNodeWriteKind.Load, option);
  return root;
};

/** Supply one explicit child and leave both default layers absent from D. */
const itemSchema: BlueprintSchema = {
  type: 'object',
  properties: {
    value: { type: 'number', default: -1 },
    label: { type: 'string', default: 'item' },
    priority: {
      type: 'string',
      default: 'schema',
      controls: { default: 'control' },
    },
  },
};

// filid:contract settle-recursive-fill
describe('92C-01 원본 없는 재귀 사슬', () => {
  it('호출자의 push(undefined)가 만든 배열 자리는 재귀 아이템을 유한하게 연다', () => {
    const root = loadGeneric(
      {
        type: 'object',
        properties: {
          id: { type: 'string' },
          children: { type: 'array', items: { $ref: '#' } },
        },
      },
      { id: 'root', children: [] },
    );
    expect(
      settleFieldNodeItems(root.__childrenByName__!.children, {
        kind: 'push',
        value: undefined,
      }),
    ).toBe(1);
    expect(
      root.__childrenByName__!.children.children![0].__childrenByName__!
        .children.__value__,
    ).toEqual([]);
    expect(root.runtime.diagnostics).toEqual({ status: 'stable' });
  });
  it('78C-02 호출자가 준 배열 값은 유한 재귀 확장을 허용한다', () => {
    const root = loadGeneric(
      {
        type: 'array',
        items: {
          type: 'object',
          properties: { next: { $ref: '#' } },
        },
      },
      [{ next: [{ next: [] }] }],
    );
    expect(root.__outputValue__).toEqual([{ next: [{}] }]);
    expect(
      root.children![0].__childrenByName__!.next.children![0]
        .__childrenByName__!.next.__value__,
    ).toEqual([]);
    expect(root.runtime.diagnostics).toEqual({ status: 'stable' });
  });

  it('D가 재귀 키를 []로 명시하면 채움 사슬을 닫는다', () => {
    const root = loadGeneric({
      type: 'array',
      default: [{ next: [] }],
      items: {
        type: 'object',
        properties: { next: { $ref: '#' } },
      },
    });
    expect(root.__outputValue__).toEqual([{}]);
    expect(root.children![0].__childrenByName__!.next.__value__).toEqual([]);
    expect(root.runtime.diagnostics).toEqual({ status: 'stable' });
  });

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

/** The array D creates the item before its a→b→c→d gates can flip. */
const gatedItemSchema: BlueprintSchema = {
  type: 'array',
  default: [{}],
  items: {
    type: 'object',
    properties: {
      a: { type: 'boolean', default: true },
      b: {
        type: 'boolean',
        default: true,
        controls: { active: '../a === true' },
      },
      c: {
        type: 'boolean',
        default: true,
        controls: { active: '../b === true' },
      },
      d: {
        type: 'boolean',
        default: true,
        controls: { active: '../c === true' },
      },
    },
  },
};

describe('92C-03 첫 평가와 게이트 뒤집힘의 라운드', () => {
  it('뒤집힌 게이트가 만든 branch의 무게이트 자손도 다음 라운드에 채운다', () => {
    const root = loadGeneric({
      type: 'array',
      default: [{}],
      items: {
        type: 'object',
        properties: {
          a: { type: 'boolean', default: true },
          branch: {
            type: 'object',
            controls: { active: '../a === true' },
            properties: { label: { type: 'string', default: 'next-round' } },
          },
        },
      },
    });
    expect(root.__outputValue__).toEqual([
      { a: true, branch: { label: 'next-round' } },
    ]);
  });
  it('새로 채운 배열의 아이템 게이트 첫 평가는 같은 라운드로 이어진다', () => {
    const root = loadGeneric({
      type: 'array',
      default: [{}],
      items: {
        type: 'object',
        properties: {
          nested: {
            type: 'array',
            default: [{}],
            items: {
              type: 'object',
              controls: { active: 'true' },
              properties: { label: { type: 'string', default: 'filled' } },
            },
          },
        },
      },
    });
    expect(root.__outputValue__).toEqual([{ nested: [{ label: 'filled' }] }]);
  });
  it('배열 D의 a→b→c→d는 이어 채움 1회와 전이 4회, 상한 4로 안정된다', () => {
    const root = loadGeneric(gatedItemSchema);
    expect(root.__outputValue__).toEqual([
      { a: true, b: true, c: true, d: true },
    ]);
    expect(root.runtime.diagnostics).toEqual({ status: 'stable' });
  });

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

  it('게이트 없는 배열 D의 아이템 자손은 전이 1회에 채운다', () => {
    const root = loadGeneric({
      type: 'array',
      default: [{}],
      items: itemSchema,
    });
    expect(root.runtime.diagnostics).toEqual({ status: 'stable' });
    expect(root.__outputValue__).toEqual([
      { value: -1, label: 'item', priority: 'control' },
    ]);
  });
});

describe('92C-04 게이트 없는 객체 순환', () => {
  const selfSchema: BlueprintSchema = {
    type: 'object',
    properties: { next: { $ref: '#' } },
  };

  it.each([undefined, {}])(
    '원본 %j 아래에서 참조 holder가 처음 반복되는 자리까지만 연다',
    (input) => {
      runOnStepReference(selfSchema, () => {
        const root = loadGeneric(selfSchema, input);
        const next = root.__childrenByName__!.next;
        expect(next.__childrenByName__!.next.path).toBe('/next/next');
        expect(
          next.__childrenByName__!.next.__childrenByName__?.next,
        ).toBeUndefined();
        expect(root.runtime.diagnostics).toEqual({ status: 'stable' });
      });
    },
  );

  it('조건이 순환을 담은 필드를 켜도 예산 오류 없이 같은 자리에서 멈춘다', () => {
    const schema: BlueprintSchema = {
      type: 'object',
      $defs: {
        node: {
          type: ['object', 'null'],
          properties: { next: { $ref: '#/$defs/node' } },
        },
      },
      properties: {
        open: { type: 'boolean' },
        tree: {
          $ref: '#/$defs/node',
          controls: { active: '../open === true' },
        },
      },
    };
    runOnStepReference(schema, () => {
      const root = loadGeneric(schema, { open: false, tree: {} });
      writeFieldNode(
        root.__childrenByName__!.open,
        true,
        FieldNodeWriteKind.Input,
        WriteOption.Overwrite,
      );
      const tree = root.__childrenByName__!.tree;
      const next = tree.__childrenByName__!.next;
      expect(next.__childrenByName__!.next.path).toBe('/tree/next/next');
      expect(root.runtime.diagnostics).toEqual({ status: 'stable' });
    });
  });
});
