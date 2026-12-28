import { describe, expect, it } from 'vitest';

import type {
  BlueprintSchema,
} from '@/schema-form/core/engine/structures/blueprint';
import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/foundations/types/value';

import { FormErrorCode } from '@/schema-form/errors';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { settleFieldNodeItems } from '../processes/translate';
import { writeSettlementFixture as writeFieldNode } from '../../../__tests__/fixtures/writeSettlementFixture';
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
    ).toBeUndefined();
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
    '원본 %j에서도 끝나지 않으므로 구조 한도로 불러오기를 거부한다',
    (input) => {
      const { root } = createTestTree(selfSchema);
      expect(() =>
        writeFieldNode(
          root,
          input,
          FieldNodeWriteKind.Load,
          WriteOption.Overwrite,
        ),
      ).toThrow(
        expect.objectContaining({ code: FormErrorCode.BudgetExceeded }),
      );
      expect(root.runtime.diagnostics).toMatchObject({
        status: 'degraded',
        cause: 'budget',
        exceededBudget: 'structure',
      });
      expect(root.children ?? []).toEqual([]);
    },
  );

  it('조건이 끝없는 객체 순환을 열면 구조 한도로 입력을 버리고 닫힌 상태를 복원한다', () => {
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
    const root = runOnStepReference(schema, () =>
      loadGeneric(schema, { open: false, tree: {} }),
    );
    expect(() =>
      writeFieldNode(
        root.__childrenByName__!.open,
        true,
        FieldNodeWriteKind.Input,
        WriteOption.Overwrite,
      ),
    ).toThrow(
      expect.objectContaining({ code: FormErrorCode.BudgetExceeded }),
    );
    expect(root.runtime.diagnostics).toMatchObject({
      status: 'degraded',
      cause: 'budget',
      exceededBudget: 'structure',
    });
    expect(root.__outputValue__).toEqual({ open: false });
    expect(root.__childrenByName__!.tree).toBeUndefined();
  });
});
