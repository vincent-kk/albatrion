import { resolve } from 'node:path';
import { afterEach, expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';
import { replayInputs } from '../processes/calculate/processes/settle/wave/__tests__/fixtures/replayInputs';
import { readCell } from '../processes/calculate/processes/settle/wave/utils/publish/readCell';
import * as bound from '../processes/calculate/processes/settle/wave/utils/structure/decideBoundGate';
import { CELL } from '../processes/calculate/structures/graph/constants/occurrenceKinds';
import * as structure from '../processes/calculate/processes/settle/wave/utils/structure/settleFlips';
import { judgeModelAnswer } from './fixtures/judgeModelAnswer';
import { readModelAnswers } from './fixtures/modelAnswers';

const ref = { $ref: '#/$defs/N' };
const number = { type: 'number' };
const node = { type: ['object', 'null'], properties: { v: number, next: ref } };
const table = resolve(__dirname, '../../../../tools/model-scenes/boundary-answers.jsonl');
const cases = readModelAnswers(table).filter(({ name }) =>
  name === 'recursive-admission/shell' ||
  /^(if-reading\/)?gated-shapes\/recursion\/fragment\/list\/(inside|outside)\/declared\/next\/(written|reversed)\/(load|write)$/.test(String(name)),
);

afterEach(() => {
  vi.restoreAllMocks();
});

it('admits a condition reading through a recursive shell, alone and with a handler', () => {
  const shell = cases.find(({ name }) => name === 'recursive-admission/shell')!;
  expect(judgeModelAnswer(shell)).toEqual({ kind: 'same' });
  const last = shell.reads.at(-1)!;
  const output = last.output as { rows: object };
  expect(
    judgeModelAnswer({
      ...shell,
      inject: { '#/properties/v': [{ write: { '/rows/v': 1 } }] },
      steps: [...shell.steps, { set: ['v', 7] }],
      reads: [
        ...shell.reads,
        {
          own: { ...last.own, '/v': 7, '/rows/v': 1 },
          output: { ...output, v: 7, rows: { ...output.rows, v: 1 } },
        },
      ],
    }),
  ).toEqual({ kind: 'same' });
});

it('uses an inherited decision above a list for every recursive fragment', () => {
  const fragments = cases.filter(({ name }) => name !== 'recursive-admission/shell');
  expect(fragments).toHaveLength(12);
  expect(fragments.map((answer) => [answer.name, judgeModelAnswer(answer)])).toEqual(
    fragments.map(({ name }) => [name, { kind: 'same' }]),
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

it('reads a row at its new position through the template of the former occupant', () => {
  const next = { ...ref, controls: { active: '../h === 1' } };
  const d = { ...number, controls: { derived: '/memo + 1' } };
  const { outputs } = replayInputs(
    {
      type: 'object',
      properties: { memo: number, rows: { type: 'array', items: ref } },
      $defs: { N: { ...node, properties: { h: number, next, d } } },
    } as AuthoredSchema,
    { memo: 5, rows: [{ h: 1, next: null }, {}] },
    [{ insert: ['/rows', 0, {}] }],
  );
  expect(outputs[1]).toEqual({ memo: 5, rows: [{ d: 6 }, { h: 1, next: { d: 6 }, d: 6 }, { d: 6 }] });
});

it('enters an expanded region before comparing twin indices after a row moves', () => {
  const rows = { type: 'array', items: ref };
  const d = { ...number, controls: { derived: '/memo + 1' } };
  const next = { ...ref, controls: { active: '../h === 1' } };
  const h = { ...number, controls: { active: '/memo !== 1' } };
  const fragment = { controls: { active: '/memo === 1' }, properties: { u: { ...number, default: 7 } } };
  const { root } = replayInputs(
    {
      type: 'object',
      properties: { memo: number, rows, e: { ...number, controls: { derived: '../memo + 1' } } },
      $defs: { N: { ...node, properties: { v: number, d, next, h }, allOf: [fragment] } },
    } as AuthoredSchema,
    { memo: 5, rows: [] },
    [
      { set: ['/rows', []] },
      { push: ['/rows', { v: 2, next: null, h: 2, u: 1 }] },
      { set: ['/rows', [
        { v: 1, next: { v: 1, next: null, h: 2 }, u: 1 },
        { v: 5, next: null, h: 1 },
        { v: 5, next: { v: 1, next: null, h: 1 } },
      ]] },
      { insert: ['/rows', 0, { v: 4, next: { v: 1, next: { v: 4, next: null, h: 1 } }, h: 1, u: 1 }] },
    ],
  );
  expect(root.find('/rows/2/next/d')?.value).toBe(6);
});

it('reads a key below a newly opened fragment from the same snapshot as the outer condition', () => {
  const initial = new Map<number, readonly unknown[]>();
  const { decideBoundGate } = bound;
  vi.spyOn(bound, 'decideBoundGate').mockImplementation((state, id, gate) => {
    for (const read of state.template[id].reads[state.local[id]]) {
      const at = state.instanceMap[id][read];
      if (state.kind[at] === CELL && !initial.has(at))
        initial.set(at, [readCell(state.snapshot, at), state.snapshot.solved[at]]);
    }
    decideBoundGate(state, id, gate);
  });
  const h = { ...number, controls: { active: '../x === 1' } };
  const fragment = { properties: { next: ref }, controls: { active: './v === 1' } };
  const last = { v: 0, next: null, h: 7, x: 1 };
  const third = { v: 1, next: last, h: 6, x: 1 };
  const second = { v: 1, next: third, h: 5, x: 1 };
  const top = { v: 1, next: second, h: 4, x: 1 };
  const { outputs } = replayInputs(
    {
      type: 'object',
      properties: { top: ref, on: number, memo: number, v: number },
      $defs: { N: { type: 'object', properties: { v: number, h }, allOf: [fragment] } },
    } as AuthoredSchema,
    { v: 1, top: { v: 0 } },
    [{ merge: { top } }, { merge: { top: { next: { x: 2 } } } }],
  );
  expect([...initial.values()]).toEqual(expect.arrayContaining([[1, 1], [0, 0]]));
  expect(outputs[1]).toEqual({ v: 1, top });
  expect(outputs[2]).toEqual({ v: 1, top: { ...top, next: { v: 1, next: third, x: 2 } } });
});

it('settles every decision of a newly opened shell before granting entries', () => {
  const sizes: number[] = [];
  const { settleFlips } = structure;
  vi.spyOn(structure, 'settleFlips').mockImplementation((state, flips) => {
    // Loading the initial twin visits this function with no entries before decisions start.
    if (flips.length) sizes.push(state.work.heap.size);
    settleFlips(state, flips);
  });
  const u = { ...number, controls: { active: '/memo === 1' } };
  const d = { ...number, controls: { derived: '/memo + 1' } };
  const next = { ...ref, controls: { active: '../v === 1' } };
  const { outputs } = replayInputs(
    {
      type: 'object',
      properties: { memo: number, rows: ref },
      $defs: { N: { ...node, properties: { v: number, next, u, d } } },
    } as AuthoredSchema,
    { memo: 1, rows: { v: 1 } },
    [{ set: ['/rows/v', 1] }, { set: ['/rows/v', 2] }, { set: ['/rows/v', 1] }],
  );
  expect(sizes.length).toBeGreaterThan(0);
  expect(new Set(sizes)).toEqual(new Set([0]));
  expect(outputs[3]).toEqual({ memo: 1, rows: { v: 1, next: { d: 2 }, d: 2 } });
});
