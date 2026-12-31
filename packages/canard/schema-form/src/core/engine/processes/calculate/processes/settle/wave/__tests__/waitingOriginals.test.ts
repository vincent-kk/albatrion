import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';
import type { FieldNode } from '@/schema-form/core/surface';

/** What `/r/1/p` shows after a write to a row that moved there, and what the row shows back at its first place. */
type Course = readonly [away: unknown, back: unknown];

type Case = readonly [
  title: string,
  first: object,
  later: object,
  kept: unknown,
  given: Readonly<Record<string, unknown>>,
  course: Course,
];

const number = { type: 'number' };
const rows = { items: number };
const names = { properties: { x: number } };
const otherNames = { properties: { y: number } };
const controls = { active: '/a === 1' };

/** A row that declares `p` always. */
const place = (p: object) => ({ type: 'object', properties: { p } });
const EMPTY_PLACE = { type: 'object', properties: {} };

/** The only fixed place of `r` declares `p` as `first`. A handler of `w` writes while the row is at the place after it. */
const moveAndWrite = (
  first: object,
  later: object,
  kept: unknown,
  given: Case[4],
): Course => {
  const inject = (value: unknown) => (value === 1 ? given : undefined);
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        a: number,
        w: { ...number, controls: { inject } },
        r: { type: 'array', prefixItems: [place(first)], items: later },
      },
    } as unknown as AuthoredSchema,
    defaultValue: { a: 0, r: [{ p: kept }] },
  }) as FieldNode;
  const read = (index: number) =>
    (root.outputValue as { r: { p?: unknown }[] }).r[index].p;
  const list = root.find('/r') as FieldNode & {
    insert(index: number, value: unknown): unknown;
    remove(index: number): unknown;
  };
  list.insert(0, {});
  root.find('/w')!.setValue(1 as never);
  const away = read(1);
  list.remove(0);
  return [away, read(0)];
};

/** A place without the field is to a form the same as a condition that turns the field off: what the field kept waits. */
describe('the original of a field while its row lies where no such field is', () => {
  it.each<Case>([
    [
      'an object given to an object',
      names,
      place(rows),
      { x: 7 },
      { '/r/1/p': { x: 9 } },
      [{ x: 9 }, { x: 7 }],
    ],
    [
      'an object given where a number stands',
      names,
      place(number),
      { x: 7 },
      { '/r/1/p': { x: 9 } },
      [undefined, { x: 7 }],
    ],
    [
      'a part of the object',
      names,
      place(rows),
      { x: 7 },
      { '/r/1/p/x': 9 },
      [{ x: 9 }, { x: 7 }],
    ],
    [
      'a part of the list',
      rows,
      place(names),
      [7],
      { '/r/1/p/0': 9 },
      [[9], [7]],
    ],
    [
      'a value at a name that nobody declares there',
      names,
      EMPTY_PLACE,
      { x: 7 },
      { '/r/1/p': 9 },
      [9, { x: 7 }],
    ],
  ])('waits through %s', (_, first, later, kept, given, course) => {
    expect(moveAndWrite(first, later, kept, given)).toEqual(course);
  });

  it.each<Case>([
    [
      'a list given to a list',
      rows,
      place(names),
      [7],
      { '/r/1/p': [9] },
      [[9], [undefined]],
    ],
    ['a number', names, place(otherNames), { x: 7 }, { '/r/1/p': 9 }, [9, 9]],
    [
      'a number whose field appears and cannot read it',
      names,
      place({ ...number, controls }),
      { x: 7 },
      { '/a': 1, '/r/1/p': 9 },
      [9, 9],
    ],
    [
      'a list of rows given anew',
      names,
      EMPTY_PLACE,
      { x: 7 },
      { '/r': [{}, { p: { x: 9 } }] },
      [{ x: 9 }, undefined],
    ],
    [
      'an object that replaces a cleared one',
      names,
      place(otherNames),
      { x: 7 },
      { '/r/1/p': undefined, '/r/1/p/x': 9 },
      [{ x: 9 }, undefined],
    ],
    [
      'an object that says nothing of a number whose field appears',
      names,
      place({ ...number, controls }),
      { x: 7 },
      { '/a': 1, '/r/1': {} },
      [undefined, undefined],
    ],
    [
      'an object that says nothing of a number that a piece declares from now on',
      names,
      { type: 'object', allOf: [{ controls, properties: { p: number } }] },
      { x: 7 },
      { '/a': 1, '/r/1': {} },
      [undefined, undefined],
    ],
    [
      'another object that says nothing of such a number',
      names,
      { type: 'object', allOf: [{ controls, properties: { p: number } }] },
      { x: 7 },
      { '/a': 1, '/r/1': { z: 1 } },
      [undefined, undefined],
    ],
  ])('ends with %s', (_, first, later, kept, given, course) => {
    expect(moveAndWrite(first, later, kept, given)).toEqual(course);
  });

  it('leaves together with what the place itself was given', () => {
    expect(
      moveAndWrite(names, place(rows), { x: 7, e: 1 }, { '/r/1/p/z': 9 }),
    ).toEqual([
      { e: 1, z: 9 },
      { x: 7, e: 1, z: 9 },
    ]);
  });

  it('does not stand in the way of a list that a rule gives a field without rows', () => {
    expect(
      moveAndWrite(rows, place({ ...names, controls }), [7], {
        '/a': 1,
        '/r/1/p': [9],
      }),
    ).toEqual([[9], [7]]);
  });
});
