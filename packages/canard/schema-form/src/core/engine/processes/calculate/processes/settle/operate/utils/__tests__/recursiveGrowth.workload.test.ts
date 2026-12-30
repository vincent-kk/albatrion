import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { FieldNode } from '@/schema-form/core/surface';
import { FormErrorCode } from '@/schema-form/errors';

import { compileForm, createEngineState } from './fixtures/createEngineState';
import { NUMBER, run } from './fixtures/drawnInputs';

type Schema = Record<string, unknown>;
type Shape = 'fields' | 'rows';

const again = { $ref: '#/$defs/A' };
const NAMES = ['l', 'm', 'n'];
/** One place where the definition comes again: a field, or a list that starts with a row. */
const place = (shape: Shape, more: Schema = {}): Schema =>
  shape === 'rows'
    ? { type: 'array', items: again, default: [{}], ...more }
    : { ...again, ...more };
const places = (count: number, shape: Shape, more?: Schema): Schema =>
  Object.fromEntries(
    NAMES.slice(0, count).map((name) => [name, place(shape, more)]),
  );
const define = (properties: Schema, more: Schema = {}) => ({
  A: { type: 'object', properties, ...more },
});

/** Read the failure of an input that has to fail. */
const fail = (give: () => unknown): object => {
  try {
    give();
  } catch (error) {
    const { code, details } = error as { code: string; details: object };
    return { code, details };
  }
  throw new Error('Expected the input to fail');
};
const LIMIT = {
  code: FormErrorCode.BudgetExceeded,
  details: { phase: 'structure', cause: 'structureLimit' },
};

describe.each<[number, Shape]>([
  [1, 'fields'],
  [2, 'fields'],
  [3, 'fields'],
  [1, 'rows'],
  [2, 'rows'],
  [3, 'rows'],
])('a definition that holds itself without an end %i times in %s', (count, shape) => {
  const open = (value: Schema) =>
    nodeFromJSONSchema({
      jsonSchema: {
        type: 'object',
        properties: { u: NUMBER, w: NUMBER },
        allOf: [
          {
            controls: { active: '/u === 1 && /w !== 1' },
            properties: { r: again },
          },
        ],
        $defs: define(places(count, shape)),
      },
      defaultValue: value,
    } as never) as FieldNode;
  const set = (root: FieldNode, path: string, value: unknown) =>
    root.find(path)!.setValue(value as never);

  it('stops a load by name', () => {
    expect(fail(() => open({ u: 1 }))).toMatchObject(LIMIT);
  });

  it('stops a write by name, and the form goes on as it was', () => {
    const root = open({ u: 0 });
    expect(fail(() => set(root, '/u', 1))).toMatchObject(LIMIT);
    expect(root.value).toEqual({ u: 0 });
    set(root, '/w', 1);
    set(root, '/u', 1);
    expect(root.value).toEqual({ u: 1, w: 1 });
  });

  it('stops a reset by name, and the form goes on as it was', () => {
    const root = open({ u: 1, w: 1 });
    set(root, '/u', 0);
    set(root, '/w', 0);
    expect(fail(() => root.find('/u')!.resetSubtree())).toMatchObject(LIMIT);
    expect(root.value).toEqual({ u: 0, w: 0 });
  });
});

/** Definitions that bring each other by several ways, on every level again. While `u` is 1 only a value of null ends them. */
const meet = (value: Schema) => {
  const isOn = { controls: { active: '/u === 1' } };
  const next = (schema: Schema): Schema => ({ properties: { next: schema } });
  const [A, B, C] = ['A', 'B', 'C'].map((name) => ({ $ref: '#/$defs/' + name }));
  const nullable = { type: ['object', 'null'] };
  const own = { ...nullable, allOf: [A], controls: { active: '../x === 1' } };
  return nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { u: NUMBER, r: A },
      $defs: {
        A: {
          ...nullable,
          allOf: [
            { ...next(own), controls: { active: './x === 1' } },
            next({ oneOf: [{ ...C, ...isOn }] }),
          ],
        },
        B: {
          allOf: [next({ anyOf: [{ ...B, ...isOn }] }), next({ allOf: [C] }), next({ oneOf: [C] })],
        },
        C: { allOf: [{ ...next({ oneOf: [B] }), ...isOn }, next({ anyOf: [A] }), B] },
      },
    },
    defaultValue: value,
  } as never) as FieldNode;
};

describe('definitions that bring each other by several ways on every level', () => {
  it('stop an input by name, and the form goes on as it was', () => {
    const value = { u: 0, r: { x: 1, next: { x: 1 } } };
    const root = meet(value);
    expect(fail(() => root.find('/u')!.setValue(1 as never))).toMatchObject(LIMIT);
    expect(root.value).toEqual(value);
  });

  it('open a value of 300 levels', () => {
    let r: Schema | null = null;
    for (let level = 0; level < 300; level++) r = { x: 1, next: r };
    const root = meet({ u: 1, r });
    expect(root.find('/r' + '/next'.repeat(299))!.value).toEqual({ x: 1, next: null });
  });
});

/** Load a form, let a condition open the rest of it, and count the fields it shows then. */
const count = (schema: Schema, value: Schema): number => {
  const engine = createEngineState(
    compileForm({
      type: 'object',
      ...schema,
      properties: { on: NUMBER, ...(schema.properties as Schema) },
    } as Parameters<typeof compileForm>[0]),
  );
  const settled = { kind: 'settled', reports: [] };
  expect(
    run(engine, { kind: 'load', scope: 'mount', value: { on: 0, ...value } }),
  ).toMatchObject(settled);
  expect(
    run(engine, {
      kind: 'write',
      target: { segments: ['on'] },
      origin: 'call',
      mode: 'replace',
      value: 1,
    }),
  ).toMatchObject(settled);
  return engine.state!.liveCount;
};
const whileOn = { controls: { active: '/on === 1' } };

describe('a form that only becomes large opens', () => {
  /** Every level counts its number and opens two more while that is small. */
  it.each<[Shape, number, number]>([
    ['fields', 15, 65_536],
    ['rows', 14, 49_151],
  ])('where a recursion in %s ends by itself after %i levels', (shape, levels, fields) => {
    const up = shape === 'rows' ? '../../../at' : '../../at';
    expect(
      count(
        {
          properties: { at: NUMBER, r: place(shape, whileOn) },
          $defs: define({
            at: { ...NUMBER, controls: { derived: up + ' + 1' } },
            ...places(2, shape, { controls: { active: '../at < ' + levels } }),
          }),
        },
        { at: 0 },
      ),
    ).toBe(fields + 1);
  });
});
