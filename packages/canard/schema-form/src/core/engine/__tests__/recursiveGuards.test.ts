import { resolve } from 'node:path';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';
import * as compiler from '../processes/calculate/processes/prepare/utils/compileGraph';
import { compileRoot } from '../processes/calculate/processes/prepare/utils/compileGraph/utils/compileRoot';
import { readAdmissionFeatures } from '../processes/calculate/processes/prepare/utils/compileGraph/utils/readAdmissionFeatures';
import { judgeModelAnswer } from './fixtures/judgeModelAnswer';
import { readModelAnswers } from './fixtures/modelAnswers';

const ref = { $ref: '#/$defs/N' };
const number = { type: 'number' };
const node = { type: ['object', 'null'], properties: { v: number, next: ref } };
const table = resolve(__dirname, '../../../../tools/model-scenes/boundary-answers.jsonl');

beforeEach(() => {
  vi.spyOn(compiler, 'compileGraph').mockImplementation((input) =>
    compileRoot(input, readAdmissionFeatures(input.root)),
  );
});
afterEach(() => {
  vi.restoreAllMocks();
});

it('uses an inherited decision above a list for every recursive fragment', () => {
  const cases = readModelAnswers(table).filter(({ name }) =>
    /^(if-reading\/)?gated-shapes\/recursion\/fragment\/list\/(inside|outside)\/declared\/next\/(written|reversed)\/(load|write)$/.test(String(name)),
  );
  expect(cases).toHaveLength(12);
  expect(cases.map((answer) => [answer.name, judgeModelAnswer(answer)])).toEqual(
    cases.map(({ name }) => [name, { kind: 'same' }]),
  );
});

it('climbs three levels before looking for the fragment at a repeated site', () => {
  const last = { v: 0, next: null };
  const top = { v: 0, next: { v: 1, next: { v: 0, next: { v: 0, next: last } } } };
  const piece = { properties: { w: { ...number, default: 7 } } };
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { top: ref },
      $defs: {
        N: {
          ...node,
          allOf: [{
            controls: { active: './v === 1' },
            properties: { next: { properties: { next: { properties: { next: piece } } } } },
          }],
        },
      },
    } as AuthoredSchema,
    defaultValue: { top } as never,
  });
  expect(root.outputValue).toEqual({
    top: { v: 0, next: { v: 1, next: { v: 0, next: { v: 0, next: { ...last, w: 7 } } } } },
  });
});

it('keeps the condition of a reference preceded by a one-level contribution', () => {
  const once = { ...number, default: 9 };
  const next = { ...ref, controls: { active: '../v === 1' } };
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { top: { ...ref, properties: { next: { properties: { once } } } } },
      $defs: { N: { ...node, properties: { v: number, next } } },
    } as AuthoredSchema,
    defaultValue: { top: { v: 1, next: { v: 1, next: { v: 0, next: null } } } } as never,
  });
  expect(root.outputValue).toEqual({ top: { v: 1, next: { v: 1, once: 9, next: { v: 0 } } } });
  root.find('/top/v')!.setValue(0);
  expect(root.outputValue).toEqual({ top: { v: 0 } });
  root.find('/top/v')!.setValue(1);
  expect(root.outputValue).toEqual({ top: { v: 1, next: { v: 1, once: 9, next: { v: 0 } } } });
});

it('reads an undeclared key at its own stable parent', () => {
  const d = { ...number, controls: { derived: '../aux + 1' } };
  const x = { ...number, controls: { active: '../aux === 1' } };
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { rows: ref },
      $defs: { N: { ...node, properties: { next: ref, d, x } } },
    } as AuthoredSchema,
    defaultValue: { rows: { aux: 1, x: 1, next: { aux: 2, x: 2, next: null } } } as never,
  });
  expect(root.outputValue).toEqual({ rows: { aux: 1, x: 1, d: 2, next: { aux: 2, d: 3, next: null } } });
});

it('reads only the arguments of the selected expression at each level', () => {
  const d = { ...number, controls: { derived: '../../v + 1' } };
  const override = { ...number, controls: { derived: '/memo + 7' } };
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { memo: number, v: number, on: number, rows: ref },
      $defs: {
        N: {
          ...node,
          properties: { ...node.properties, d },
          allOf: [{ properties: { d: override }, controls: { active: '/on === 1' } }],
        },
      },
    } as AuthoredSchema,
    defaultValue: { on: 1, memo: 5, v: 3, rows: { v: 2, next: { v: 2, next: null } } } as never,
  });
  expect(root.outputValue).toEqual({
    on: 1, memo: 5, v: 3, rows: { v: 2, d: 12, next: { v: 2, d: 12, next: null } },
  });
  root.find('/on')!.setValue(0);
  expect(root.outputValue).toEqual({
    on: 0, memo: 5, v: 3, rows: { v: 2, d: 4, next: { v: 2, d: 3, next: null } },
  });
});

it('reads the decision of a recursive list even when its output is empty', () => {
  const rows = { type: 'array', items: ref };
  const next = { ...rows, controls: { active: '../h !== 1' } };
  const h = { ...number, controls: { active: '../v !== 1' } };
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { rows },
      $defs: {
        N: {
          type: 'object',
          properties: { v: number, next, h },
          allOf: [{ properties: { u: number }, controls: { active: './v !== 1' } }],
        },
      },
    } as AuthoredSchema,
    defaultValue: { rows: [{ v: 1, next: [{ v: 1, next: [], h: 2, u: 2 }] }] } as never,
  });
  expect(root.find('/rows/0/next/0/next')).not.toBeNull();
  expect(root.outputValue).toEqual({ rows: [{ v: 1, next: [{ v: 1, u: 2 }] }] });
});
