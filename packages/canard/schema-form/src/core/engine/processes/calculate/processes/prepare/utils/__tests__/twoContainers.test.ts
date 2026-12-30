import { describe, expect, it } from 'vitest';

import { blueprint } from '../../../../../compile';
import { buildGraphInput } from '../buildGraphInput';
import { compileGraph } from '../compileGraph';

const number = { type: 'number' };
const rows = { items: number };
const names = { properties: { e: number } };
const field = (schema: object) => ({ properties: { k: schema } });
const when = (active: string, schema: object) => ({ ...schema, controls: { active } });
const refer = (name: string) => ({ $ref: `#/$defs/${name}` });

/** Compile a form and tell the name of its refusal, or that it is served. */
const compile = (form: object) => {
  const compiled = compileGraph(
    buildGraphInput(
      blueprint({
        type: 'object',
        ...form,
        properties: { u: number, v: number, ...(form as { properties?: object }).properties },
      } as Parameters<typeof blueprint>[0]),
    ),
  );
  return typeof compiled === 'string' ? compiled : 'served';
};

describe('a field that can have rows and names at once', () => {
  it.each<[string, object]>([
    ['one declaration gives both', field({ ...rows, ...names })],
    ['two pieces of the field give them', field({ allOf: [rows, names] })],
    ['the names are written first', field({ allOf: [names, rows] })],
    ['two pieces of the object around give them', { allOf: [field(rows), field(names)] }],
    ['conditions that can hold at once give them', { allOf: [when('./u === 1', field(rows)), when('./v === 1', field(names))] }],
    [
      'two definitions meet at one place',
      {
        properties: { next: { allOf: [refer('A'), refer('B')] } },
        $defs: { A: field(rows), B: field(names) },
      },
    ],
    [
      'a type decides only under a condition',
      { allOf: [field(rows), field(names), when('./u === 1', field({ type: 'object' }))] },
    ],
    ['both hold for all values but one', { allOf: [when('./u !== 1', field(rows)), when('./u !== 2', field(names))] }],
    ['the literals of the field say another kind', field({ enum: ['a'], allOf: [rows, names] })],
  ])('is refused by name where %s', (_, form) => {
    expect(compile(form)).toBe('arrayProperties');
  });

  it.each<[string, object]>([
    ['a type says that it is an object', field({ allOf: [rows, { ...names, type: 'object' }] })],
    ['a type with a condition that is always true says it', { allOf: [field(rows), field(names), { ...field({ type: 'object' }), controls: { active: true } }] }],
    ['a type says that it is a list', field({ allOf: [names, { ...rows, type: 'array' }] })],
    ['the declaration of the names has none', field({ allOf: [rows, { properties: {} }] })],
    [
      'a type that always applies says it while conditions bring both',
      { allOf: [field({ type: 'object' }), when('./u === 1', field(rows)), when('./v === 1', field(names))] },
    ],
  ])('is served where %s', (_, form) => {
    expect(compile(form)).toBe('served');
  });

  it.each<[string, object]>([
    [
      'two values of a tag',
      {
        controls: { discriminator: 'kind' },
        oneOf: ['x', 'y'].map((kind, at) => ({
          properties: { kind: { const: kind }, k: at ? names : rows },
        })),
      },
    ],
    ['two values of one field', { allOf: [when('./u === 1', field(rows)), when('./u === 2', field(names))] }],
    ['one value of a field and all others', { allOf: [when('./u === 1', field(rows)), when('./u !== 1', field(names))] }],
    ['a condition and its opposite', { if: { properties: { u: { const: 1 } } }, then: field(rows), else: field(names) }],
    ['one of them is switched off', { allOf: [field(rows), { ...field(names), controls: { active: false } }] }],
  ])('is served where the two never apply together: %s', (_, form) => {
    expect(compile(form)).toBe('served');
  });
});
