import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { FieldNode } from '@/schema-form/core/surface';

const number = { type: 'number' };
/** Shows after the load, so that it looks for a default then. */
const late = { ...number, controls: { active: '/on === 1' } };
const shared = { $ref: '#/$defs/T' };
const row = { type: 'object', properties: { x: number, y: late } };
const level = {
  type: ['object', 'null'],
  properties: { x: number, y: late, next: shared },
};

/**
 * Two objects use one definition: `plain` states nothing, and `special` states something its fields inherit or that
 * watches them. The template of the definition is built for the one written first.
 */
const SHAPES = [
  {
    shape: 'the rows of a list',
    definition: row,
    fields: { rows: { type: 'array', items: shared } },
    hold: (value: object) => ({ rows: [value] }),
    at: '/rows/0',
  },
  {
    shape: 'the levels of a recursive property',
    definition: level,
    fields: { top: shared },
    // The first level that lies in the template of the recursion, and not in that of the form.
    hold: (value: object) => ({
      top: { next: { next: { ...value, next: null } } },
    }),
    at: '/top/next/next',
  },
].flatMap((each) => [
  { ...each, order: ['plain', 'special'] },
  { ...each, order: ['special', 'plain'] },
]);

/** Open a form with both objects in the given order. */
const open = (
  { definition, fields, hold, order }: (typeof SHAPES)[number],
  special: object,
) => {
  const places: Record<string, object> = {
    plain: { type: 'object', properties: fields },
    special: { type: 'object', properties: fields, ...special },
  };
  return nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        on: number,
        ...Object.fromEntries(order.map((name) => [name, places[name]])),
      },
      $defs: { T: definition },
    } as any,
    defaultValue: { on: 0, plain: hold({ x: 1 }), special: hold({ x: 1 }) },
  }) as unknown as FieldNode;
};

it.each(SHAPES)(
  'gives $shape the default of the object around them, with $order.0 written first',
  (form) => {
    const root = open(form, { default: form.hold({ y: 5 }) });
    root.find('/on')!.setValue(1);
    expect(root.find('/special' + form.at + '/y')!.value).toBe(5);
    expect(root.find('/plain' + form.at + '/y')!.value).toBeUndefined();
  },
);

it.each(SHAPES)(
  'runs the handler of the object around $shape for their changes, with $order.0 written first',
  (form) => {
    const seen: unknown[] = [];
    const inject = (value: unknown) => void seen.push(value);
    const root = open(form, { controls: { inject } });
    const write = (place: string, x: number) => {
      seen.length = 0;
      root.find(place + form.at + '/x')!.setValue(x);
      return [...seen];
    };
    expect(write('/plain', 2)).toEqual([]);
    expect(write('/special', 3)).toEqual([form.hold({ x: 3 })]);
  },
);
