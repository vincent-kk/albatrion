import { describe, expect, it } from 'vitest';

import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/foundations/types/value';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { writeSettlementFixture as writeFieldNode } from '../../../__tests__/fixtures/writeSettlementFixture';

// filid:contract settle-discriminator-comparison
describe('판별 게이트의 엄격 비교', () => {
  it('const 0에 −0을 쓰면 분기를 켭니다', () => {
    const { root } = createTestTree({
      type: 'object',
      controls: { discriminator: 'kind' },
      properties: { kind: { type: 'number' } },
      oneOf: [
        {
          properties: {
            kind: { type: 'number', const: 0 },
            payload: { type: 'string' },
          },
        },
      ],
    });
    writeFieldNode(
      root,
      { kind: -0, payload: '선택됨' },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.kind?.__outputValue__).toBe(-0);
    expect(root.__childrenByName__?.payload?.__outputValue__).toBe('선택됨');
    expect(root.__outputValue__).toEqual({ kind: -0, payload: '선택됨' });
    expect(root.runtime.diagnostics?.status).toBe('stable');
  });

  it.each([
    { name: 'enum [0]에 −0', tag: 0, value: -0 },
    { name: 'enum [−0]에 0', tag: -0, value: 0 },
  ])('$name을 쓰면 분기를 켭니다', ({ tag, value }) => {
    const { root } = createTestTree({
      type: 'object',
      controls: { discriminator: 'kind' },
      properties: { kind: { type: 'number' } },
      oneOf: [
        {
          properties: {
            kind: { type: 'number', enum: [tag] },
            payload: { type: 'string' },
          },
        },
      ],
    });
    writeFieldNode(
      root,
      { kind: value, payload: '선택됨' },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.payload?.__outputValue__).toBe('선택됨');
    expect(root.__outputValue__).toEqual({ kind: value, payload: '선택됨' });
    expect(root.runtime.diagnostics?.status).toBe('stable');
  });

  it('수 1과 문자열 1은 서로의 분기를 켜지 않습니다', () => {
    const { root } = createTestTree({
      type: 'object',
      controls: { discriminator: 'kind' },
      properties: { kind: { type: ['number', 'string'] } },
      oneOf: [
        {
          properties: {
            kind: { type: ['number', 'string'], const: 1 },
            numeric: { type: 'string' },
          },
        },
        {
          properties: {
            kind: { type: ['number', 'string'], const: '1' },
            textual: { type: 'string' },
          },
        },
      ],
    });
    writeFieldNode(
      root,
      { kind: 1, numeric: '수', textual: '문자열' },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.numeric?.__outputValue__).toBe('수');
    expect(root.__childrenByName__?.textual).toBeUndefined();
    expect(root.__outputValue__).toEqual({
      kind: 1,
      numeric: '수',
      textual: '문자열',
    });
    writeFieldNode(
      root,
      { kind: '1', numeric: '수', textual: '문자열' },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.numeric).toBeUndefined();
    expect(root.__childrenByName__?.textual?.__outputValue__).toBe('문자열');
    expect(root.__outputValue__).toEqual({ kind: '1', textual: '문자열' });
    expect(root.runtime.diagnostics?.status).toBe('stable');
  });

  it('읽을 수 없는 NaN은 const와 enum 판별 분기를 선택하지 않습니다', () => {
    const { root } = createTestTree({
      type: 'object',
      controls: { discriminator: 'kind' },
      properties: { kind: { type: 'number' } },
      oneOf: [
        {
          properties: {
            kind: { type: 'number', const: NaN },
            nan: { type: 'string' },
          },
        },
        {
          properties: {
            kind: { type: 'number', enum: [0, 1] },
            finite: { type: 'string' },
          },
        },
      ],
    });
    writeFieldNode(
      root,
      { kind: NaN, nan: '숨김', finite: '숨김' },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.nan?.__outputValue__).toBe(undefined);
    expect(root.__childrenByName__?.finite).toBeUndefined();
    // Neither branch applies, so both names are undeclared keys of the object.
    expect(root.__outputValue__).toEqual({ nan: '숨김', finite: '숨김' });
    expect(root.runtime.diagnostics?.status).toBe('stable');
  });
});
