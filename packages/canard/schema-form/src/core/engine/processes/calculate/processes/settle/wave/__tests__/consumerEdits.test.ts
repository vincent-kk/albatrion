import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { type FieldNode, SetValueOption } from '@/schema-form/core/surface';

import { openJointForm } from '../../../../__tests__/fixtures/openJointForm';

/**
 * A consumer holds the objects the form published and can write into them. What rules and handlers read, and what they
 * remember, is never one of those objects.
 */
const number = { type: 'number' } as const;
const object = (properties: object) => ({ type: 'object', properties });
const formula = (derived: string) => ({ ...number, controls: { derived } });
const mount = (
  properties: object,
  defaultValue: object,
  context: object = {},
): FieldNode =>
  nodeFromJSONSchema({
    jsonSchema: object(properties),
    defaultValue,
    context,
  } as Parameters<typeof nodeFromJSONSchema>[0]) as unknown as FieldNode;
const read = (value: any, path: readonly (string | number)[]): any =>
  path.reduce((at, step) => at?.[step], value);

/** A container, the address of the number a consumer spoils in it, and another address in it. */
type Box = [
  title: string,
  schema: object,
  value: object,
  spoiled: readonly (string | number)[],
  beside: string,
];
const BOXES: Box[] = [
  ['an object', object({ k: number, o: number }), { k: 1, o: 1 }, ['k'], '/box/o'],
  ['a list', { type: 'array', items: number }, [1, 1], [0], '/box/1'],
  [
    'an object in it',
    object({ inner: object({ k: number }), o: number }),
    { inner: { k: 1 }, o: 1 },
    ['inner', 'k'],
    '/box/o',
  ],
  [
    'a row in it',
    { type: 'array', items: object({ k: number }) },
    [{ k: 1 }, { k: 1 }],
    [0, 'k'],
    '/box/1/k',
  ],
];

describe.each(BOXES)('an edit of %s', (_, box, value, spoiled, beside) => {
  /** Open the form, let every rule read the container again, and let the consumer write 88 into it. */
  const open = () => {
    const seen = { formula: [], handler: [] } as Record<string, unknown[]>;
    const inject = (given: unknown) => void seen.handler!.push(read(given, spoiled));
    const root = mount(
      {
        box: { ...box, controls: { inject } },
        t: number,
        length: formula('@.note(/box) + (/t) * 0'),
      },
      { box: value, t: 1 },
      { note: (given: unknown) => seen.formula!.push(read(given, spoiled)) },
    );
    root.find(beside)?.setValue(2);
    root.find('/t')?.setValue(2);
    const published = root.outputValue;
    Reflect.set(
      read(published, ['box', ...spoiled.slice(0, -1)]),
      spoiled.at(-1)!,
      88,
    );
    for (const each of Object.values(seen)) each.length = 0;
    return { root, seen };
  };
  const address = ['/box', ...spoiled].join('/');

  it('is not what a formula reads when another field wakes it', () => {
    const { root, seen } = open();
    root.find('/t')?.setValue(3);
    expect(seen.formula).toEqual([1]);
  });

  it('is not what a formula and a handler get in the next input', () => {
    const { root, seen } = open();
    root.find(beside)?.setValue(3);
    expect(seen).toEqual({ formula: [1], handler: [1] });
  });

  it('hides no input that brings the same value', () => {
    const { root, seen } = open();
    root.find(address)?.setValue(88);
    expect(seen).toEqual({ formula: [88], handler: [88] });
    expect(read(root.outputValue, ['box', ...spoiled])).toBe(88);
  });
});

/** What has no field below it is copied from the stored value, for consumers and for rules apart. */
it.each<[string, object, object, (string | number)[], string]>([
  [
    'an object at an undeclared key',
    object({ o: number }),
    { o: 1, more: { k: 1 } },
    ['more', 'k'],
    '/box/o',
  ],
  [
    'a row no declaration offers',
    { type: 'array', prefixItems: [number] },
    [1, { k: 1 }],
    [1, 'k'],
    '/box/0',
  ],
])('an edit of %s reaches no rule and no handler', (_, box, value, spoiled, beside) => {
  const seen: unknown[] = [];
  const inject = (_value: unknown, { rootValue }: any) =>
    void seen.push(read(rootValue.box, spoiled));
  const root = mount(
    {
      box,
      t: { ...number, controls: { inject } },
      length: formula('@.note(/box) + (/t) * 0'),
    },
    { box: value, t: 1 },
    { note: (given: unknown) => seen.push(read(given, spoiled)) },
  );
  root.find(beside)?.setValue(2);
  seen.length = 0;
  read(root.outputValue, ['box', ...spoiled.slice(0, -1)]).k = 88;
  root.find('/t')?.setValue(2);
  root.find(beside)?.setValue(3);
  expect(seen).toEqual([1, 1, 1]);
});

it.each<[string, (rows: any) => void]>([
  ['wrote into a row', (rows) => void (rows[0].x = 88)],
  ['added a name to a row', (rows) => void (rows[0].more = 88)],
])(
  'gives the handler of another field the rows of the form after a consumer %s',
  (_, spoil) => {
    const sum = (rows: object[]) =>
      rows.flatMap((row) => Object.values(row)).reduce((all, x) => all + x, 0);
    const inject = (_: unknown, { rootValue }: any) => ({
      '/copy': sum(rootValue.rows),
    });
    const root = mount(
      {
        t: { ...number, controls: { inject } },
        rows: { type: 'array', items: object({ x: number }) },
        copy: number,
      },
      { t: 1, rows: [{ x: 1 }] },
    );
    spoil(read(root.outputValue, ['rows']));
    root.setValue({ t: 2, rows: [{ x: 1 }] }, SetValueOption.Overwrite);
    expect(root.outputValue).toEqual({ t: 2, rows: [{ x: 1 }], copy: 1 });
  },
);

/** Until a rule reads a container, consumers and the engine hold one object for it. */
it.each<[string, (root: FieldNode) => void]>([
  ['the first rule that reads it', () => undefined],
  [
    'a rule that comes back while the value is what the last one read',
    (root) => {
      const rows = root.find('/rows') as unknown as {
        push(row: object): void;
        remove(index: number): void;
      };
      rows.push({});
      rows.remove(0);
      root.find('/box/k')?.setValue(2);
      root.find('/box/k')?.setValue(1);
    },
  ],
])('gives a container of its own to %s', (_, prepare) => {
  const given: unknown[] = [];
  const reader = formula('@.note(/box) + (/t) * 0');
  const root = mount(
    {
      box: object({ k: number }),
      t: number,
      rows: { type: 'array', items: object({ reader }) },
    },
    { box: { k: 1 }, t: 1, rows: [] },
    { note: (value: object) => given.push(Reflect.get(value, 'k')) },
  );
  prepare(root);
  (root.find('/rows') as unknown as { push(row: object): void }).push({});
  given.length = 0;
  Reflect.set(root.find('/box')?.outputValue as object, 'k', 88);
  root.find('/t')?.setValue(2);
  expect(given).toEqual([1]);
});

it('hides no input after one that did not settle', () => {
  const root = mount(
    {
      on: number,
      box: object({ x: number, a: formula('/on * (../a + 1)') }),
      see: formula('((/box) || {}).x + 1'),
    },
    { on: 0, box: { x: 1, a: 0 }, see: 2 },
  );
  expect(() => root.find('/on')?.setValue(1)).toThrow();
  const box = root.find('/box');
  const before = box?.outputValue;
  Object.assign(Object(before), { x: 2 });
  root.find('/box/x')?.setValue(2);
  expect(root.outputValue).toEqual({ on: 0, box: { x: 2, a: 0 }, see: 3 });
  expect(box?.outputValue).not.toBe(before);
});

it('publishes other objects than the formulas read', () => {
  const given: unknown[] = [];
  const root = mount(
    { box: object({ inner: object({ k: number }) }), length: formula('@.note(/box)') },
    { box: { inner: { k: 1 } } },
    { note: (value: unknown) => given.push(value) },
  );
  root.find('/box/inner/k')?.setValue(2);
  const box = root.find('/box')?.outputValue;
  expect(read(root.outputValue, ['box'])).toBe(box);
  expect(read(box, ['inner'])).toBe(root.find('/box/inner')?.outputValue);
  for (const each of given) {
    expect(each).not.toBe(box);
    expect(read(each, ['inner'])).not.toBe(read(box, ['inner']));
  }
});

/** The input hides the object until the formula follows, and no handler looks before that. */
it('gives a handler a container that left and came back in one input', () => {
  const seen: unknown[] = [];
  const inject = (_: unknown, { rootValue }: any) =>
    void seen.push(structuredClone(rootValue.box));
  const properties = {
    a: number,
    b: formula('../a'),
    box: { ...object({ k: number }), controls: { active: '/a === /b' } },
    t: { ...number, controls: { inject } },
  };
  const root = openJointForm(() =>
    mount(properties, { a: 1, b: 1, box: { k: 1 }, t: 1 }),
  );
  root.find('/a')?.setValue(2);
  expect(root.outputValue).toEqual({ a: 2, b: 2, box: { k: 1 }, t: 1 });
  seen.length = 0;
  root.find('/t')?.setValue(2);
  expect(seen).toEqual([{ k: 1 }]);
});
