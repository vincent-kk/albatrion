import { describe, expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';
import { type FieldNode, SetValueOption } from '@/schema-form/core/surface';

/**
 * A condition below a hidden list has no decision and does not run: the values it was written for are missing. Each form
 * holds one that throws unless `h` has a value, so that a run shows.
 */
const number = { type: 'number' };
const object = (properties: object, more: object = {}) => ({
  type: 'object',
  properties,
  ...more,
});
const list = (items: object) => ({ type: 'array', items });
const when = (active: string, schema: object) => ({
  ...schema,
  controls: { active },
});
const hidden = (schema: object) => when('../on === 1', schema);
const inRow = object({ h: number, x: when('../h.toFixed(0) === "1"', number) });

const FORMS: Record<string, readonly [schema: object, value: unknown]> = {
  'a hidden object': [hidden(inRow), { x: 2 }],
  'a row': [hidden(list(inRow)), [{ x: 2 }]],
  'a row of a row': [
    hidden(list(object({ in: list(inRow) }))),
    [{ in: [{ x: 2 }] }],
  ],
  'a row of a list in a hidden object': [
    hidden(object({ in: list(inRow) })),
    { in: [{ x: 2 }] },
  ],
  'a tuple place': [
    hidden({ type: 'array', prefixItems: [inRow], items: false }),
    [{ x: 2 }],
  ],
  'an object of a row': [
    hidden(
      list(
        object({
          h: number,
          x: when('../h.toFixed(0) === "1"', object({ z: number })),
        }),
      ),
    ),
    [{ x: { z: 1 } }],
  ],
  'a condition behind another one in a row': [
    hidden(
      list(
        object({
          h: number,
          x: when(
            '../h !== 9',
            object({ z: when('../../h.toFixed(0) === "1"', number) }),
          ),
        }),
      ),
    ),
    [{ x: { z: 1 } }],
  ],
  'a row of a definition that holds itself': [
    hidden(list({ $ref: '#/$defs/D' })),
    [{ x: 2, n: [{ x: 3 }] }],
  ],
};
const $defs = {
  D: object({ ...inRow.properties, n: list({ $ref: '#/$defs/D' }) }),
};
const open = (rows: object, defaultValue: object, controls?: object) =>
  nodeFromJSONSchema({
    jsonSchema: object(
      { on: number, k: number, rows },
      { $defs, controls },
    ) as AuthoredSchema,
    defaultValue: defaultValue as never,
  }) as FieldNode & { value: Record<string, unknown> };
const write = (root: FieldNode, name: string, value: unknown) =>
  (root.find('/' + name) as FieldNode).setValue(value as never);

describe('a condition below a hidden list or object does not run', () => {
  it.each(Object.entries(FORMS))('%s', (_name, [rows, value]) => {
    const root = open(rows, { on: 0, rows: value });
    write(root, 'k', 3);
    expect(root.value).toEqual({ on: 0, k: 3 });
    // A value written to a hidden name is kept as it was given.
    root.setValue({ rows: value } as never, SetValueOption.Merge);
    expect(root.value).toEqual({ on: 0, k: 3, rows: value });
    // The same condition runs, and throws, as soon as the list shows.
    expect(() => write(root, 'on', 1)).toThrow(/Active expression|Multiple/);
  });

  it('when a handler gives the hidden list', () => {
    const [rows, value] = FORMS['a row']!;
    const root = open(
      rows,
      { on: 0 },
      {
        inject: (given: { k?: number }) => (given.k ? { '/rows': value } : {}),
      },
    );
    write(root, 'k', 3);
    expect(root.value).toEqual({ on: 0, k: 3 });
    expect(() => write(root, 'on', 1)).toThrow('Active expression failed');
  });
});

it('runs a formula of a row only once its list shows', () => {
  const read = vi.fn((h: unknown) => (h === undefined ? 1 : 2));
  const root = nodeFromJSONSchema({
    jsonSchema: object({
      on: number,
      k: number,
      rows: hidden(
        list(
          object({
            h: number,
            x: { ...number, controls: { derived: '@.read(../h)' } },
          }),
        ),
      ),
    }) as AuthoredSchema,
    defaultValue: { on: 0, rows: [{ h: 3 }] } as never,
    context: { read },
  }) as FieldNode;
  write(root, 'k', 3);
  expect(read).not.toHaveBeenCalled();
  write(root, 'on', 1);
  expect(read).toHaveBeenCalled();
  expect(root.value).toEqual({ on: 1, k: 3, rows: [{ h: 3, x: 2 }] });
});

it('decides a condition of a row together with the list it waited for', () => {
  const rows = hidden(list(object({ x: when('/k === 1', number) })));
  const root = open(rows, { on: 0, k: 1, rows: [{ x: 2 }] });
  write(root, 'on', 1);
  expect(root.value).toEqual({ on: 1, k: 1, rows: [{ x: 2 }] });
  write(root, 'k', 0);
  expect(root.value).toEqual({ on: 1, k: 0, rows: [{}] });
  write(root, 'on', 0);
  write(root, 'k', 1);
  write(root, 'on', 1);
  expect(root.value).toEqual({ on: 1, k: 1, rows: [{ x: 2 }] });
});
