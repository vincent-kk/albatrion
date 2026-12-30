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

describe('a field that has rows and names at once', () => {
  // Neither declaration has a condition, and the field has a node for each of the two (`layoutByValue.test.ts`).
  it.each<[string, object]>([
    ['two pieces of the field give them', field({ allOf: [rows, names] })],
    ['the names are written first', field({ allOf: [names, rows] })],
    ['two pieces of the object around give them', { allOf: [field(rows), field(names)] }],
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
    // Below a number nothing shows, so the names that a condition brings meet no rows.
    [
      'the field is a number that has rows, and a condition brings names',
      { allOf: [field(number), field(rows), when('./u === 1', field(names))] },
    ],
    [
      'the field is a number that has names, and it has a condition of its own for rows',
      { allOf: [field(names), field(number), field(when('/u === 1', rows))] },
    ],
    // One type that always applies says the same.
    [
      'types under conditions decide only together',
      { allOf: [field(rows), field(names), when('./u === 1', field({ type: 'array' })), when('./u !== 1', field({ type: 'array' }))] },
    ],
    ['a type can be left out, because another alternative needs none', { allOf: [field(rows), field(names), field({ anyOf: [{ type: 'array' }, {}] })] }],
    ['the literals of the field say another kind', field({ enum: ['a'], allOf: [rows, names] })],
  ])('is served where %s', (_, form) => {
    expect(compile(form)).toBe('served');
  });

  it.each<[string, object]>([
    ['a type says that it is an object', field({ allOf: [rows, { ...names, type: 'object' }] })],
    ['a type with a condition that is always true says it', { allOf: [field(rows), field(names), { ...field({ type: 'object' }), controls: { active: true } }] }],
    ['a type says that it is a list', field({ allOf: [names, { ...rows, type: 'array' }] })],
    ['every alternative says that it is a list', field({ ...rows, ...names, anyOf: [{ type: 'array' }, { type: 'array', minItems: 1 }] })],
    ['a type has a condition of the same text', { allOf: [when('./u === 1', field({ ...rows, ...names })), when('./u === 1', field({ type: 'array' }))] }],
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
    ['three values of one field', { allOf: [when('./u === 1', field(rows)), when('./u === 2', field(names)), when('./u === 3', field(names))] }],
    ['one of them is switched off', { allOf: [field(rows), { ...field(names), controls: { active: false } }] }],
  ])('is served where the two never apply together: %s', (_, form) => {
    expect(compile(form)).toBe('served');
  });

  // The field has a node for each of the two, and the value chooses.
  it.each<[string, object]>([
    ['one value lets both conditions hold', { allOf: [when('./u === 1', field(rows)), when('./u !== 2', field(names))] }],
    ['a condition of any kind brings one of them', { allOf: [field(rows), when('./u > 1', field(names))] }],
    ['one condition stands around both', { allOf: [when('./u === 1 && ./v === 1', { allOf: [field(rows), field(names)] })] }],
    [
      'a type decides for one value that brings both and not for another',
      { allOf: [when('./u !== 1', field(rows)), when('./u !== 2', field(names)), when('./u === 3', field({ type: 'array' }))] },
    ],
    ['both hold for all values but one', { allOf: [when('./u !== 1', field(rows)), when('./u !== 2', field(names))] }],
    ['the other one comes from a fragment of the field', field({ allOf: [rows, when('../u === 1', names)] })],
    ['a part of a conjunction brings one', { allOf: [when('./u === 1 && ./v === 1', field(rows)), when('./u !== 1', field(names))] }],
    ['two fields bring them', { allOf: [when('./u === 1', field(rows)), when('./v === 1', field(names))] }],
  ])('is served where a condition brings one of them: %s', (_, form) => {
    expect(compile(form)).toBe('served');
  });

  it('is served as a list where one declaration gives both', () => {
    expect(compile(field({ ...rows, ...names }))).toBe('served');
  });
});
