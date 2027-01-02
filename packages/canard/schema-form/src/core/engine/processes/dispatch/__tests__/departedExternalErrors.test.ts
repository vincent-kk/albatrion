import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import {
  type ArrayNode,
  type FieldNode,
  adoptFieldNodeTree,
} from '@/schema-form/core/surface';
import { applyFieldNodeFormErrors } from '@/schema-form/core/surface/utils/binding/applyFieldNodeFormErrors';
import { FieldNodeEventType } from '@/schema-form/core/engine/structures/record';

type Schema = Parameters<typeof nodeFromJSONSchema>[0]['jsonSchema'];

const number = { type: 'number' };
const string = { type: 'string' };
const row = { type: 'object', properties: { v: number } };
const while1 = (name: string, properties: object) => ({
  controls: { active: `./${name} === 1` },
  properties,
});
const list = (more: object): Schema =>
  ({
    type: 'object',
    properties: { rows: { type: 'array', ...more }, other: string },
  }) as Schema;
const pieces = (properties: object, ...allOf: object[]): Schema =>
  ({ type: 'object', properties: { g: number, other: string, ...properties }, allOf }) as Schema;

const open = (jsonSchema: Schema, defaultValue: unknown) =>
  nodeFromJSONSchema({ jsonSchema, defaultValue }) as unknown as FieldNode;
const rows = (root: FieldNode) => root.find('/rows') as ArrayNode;

interface Departure {
  how: string;
  schema: Schema;
  value: unknown;
  at: string;
  leave: (root: FieldNode) => void;
}

const DEPARTURES: Departure[] = [
  {
    how: 'its row is removed',
    schema: list({ items: number }),
    value: { rows: [1, 2] },
    at: '/rows/0',
    leave: (root) => rows(root).remove(0),
  },
  {
    how: 'the row around it is removed',
    schema: list({ items: row }),
    value: { rows: [{ v: 1 }, { v: 2 }] },
    at: '/rows/0/v',
    leave: (root) => rows(root).remove(0),
  },
  {
    how: 'its place in a tuple is removed',
    schema: list({ prefixItems: [number, string] }),
    value: { rows: [1, 'a'] },
    at: '/rows/1',
    leave: (root) => rows(root).remove(1),
  },
  {
    how: 'the list is written shorter',
    schema: list({ items: number }),
    value: { rows: [1, 2] },
    at: '/rows/1',
    leave: (root) => rows(root).setValue([1]),
  },
  {
    how: 'its piece is closed',
    schema: pieces({}, while1('g', { s: string })),
    value: { g: 1, s: 'a' },
    at: '/s',
    leave: (root) => root.find('/g')!.setValue(0),
  },
  {
    how: 'its parent takes another kind',
    schema: pieces(
      {},
      while1('g', { s: { type: 'object', properties: { x: number } } }),
      { controls: { active: './g !== 1' }, properties: { s: string } },
    ),
    value: { g: 1, s: { x: 1 } },
    at: '/s/x',
    leave: (root) => root.find('/g')!.setValue(0),
  },
  {
    how: 'a part is reset to fewer rows',
    schema: list({ items: number }),
    value: { rows: [1] },
    at: '/rows/1',
    leave: (root) => rows(root).resetSubtree(),
  },
];

describe.each(DEPARTURES)('when $how', ({ schema, value, at, leave }) => {
  const issue = { dataPath: at, message: 'X' };
  const own = { dataPath: at, message: 'Of the form' };
  /** Open the form with the field in it. */
  const start = () => {
    const root = open(schema, value);
    if (!root.find(at)) rows(root).push(2);
    expect(root.find(at)).not.toBeNull();
    return root;
  };
  const giveBoth = [
    (root: FieldNode) => root.setExternalErrors([issue, own]),
    (root: FieldNode) => root.find(at)!.setExternalErrors([issue]),
  ];

  it.each([
    { order: 'the form first', give: giveBoth },
    { order: 'the field first', give: [...giveBoth].reverse() },
  ])('an error given to the form and the field goes, $order', ({ give }) => {
    const steps = [...give, leave];
    const apart = start();
    for (const step of steps) step(apart);
    expect(apart.globalErrors).toEqual([own]);
    const joined = start();
    const field = joined.find(at)!;
    joined.batch(() => {
      for (const step of steps) step(joined);
    });
    expect(field.isActive).toBe(false);
    expect(field.errors).toEqual([issue]);
    expect(joined.globalErrors).toEqual([own]);
  });

  it('an error that another field holds as well stays', () => {
    const root = start();
    root.batch(() => {
      root.find('/other')!.setExternalErrors([issue]);
      root.find(at)!.setExternalErrors([issue]);
      leave(root);
    });
    expect(root.globalErrors).toEqual([issue]);
  });
});

describe('an error the form was given for a name no field has', () => {
  const issue = (dataPath: string) => ({ dataPath, message: dataPath });
  const first = issue('/rows/0/unknown');
  const second = issue('/rows/1/unknown/deep');
  const ofForm = issue('/rows/7/v');
  /** Open two rows and give the form its errors, as its `errors` prop does. */
  const start = () => {
    const root = open(list({ items: row }), { rows: [{ v: 1 }, { v: 2 }] });
    applyFieldNodeFormErrors(root, [first, second, ofForm], [], 'load');
    expect(root.find('/rows/0')!.unboundErrors).toEqual([first]);
    expect(root.find('/rows/1')!.unboundErrors).toEqual([second]);
    return root;
  };

  it('goes with the field that shows it', () => {
    const root = start();
    const heard: unknown[] = [];
    root.subscribe(({ type, payload }) => {
      if (type & FieldNodeEventType.UpdateGlobalError)
        heard.push(payload?.[FieldNodeEventType.UpdateGlobalError]);
    });
    rows(root).remove(0);
    expect(root.globalErrors).toEqual([second, ofForm]);
    expect(heard).toEqual([[second, ofForm]]);
    expect(root.find('/rows/0')!.unboundErrors).toEqual([second]);
  });

  it('stays when the form is given it again and another field shows it', () => {
    const root = start();
    root.batch(() => {
      rows(root).remove(0);
      applyFieldNodeFormErrors(root, [first], [], 'write');
    });
    expect(root.find('/rows/0')!.unboundErrors).toEqual([first]);
    expect(root.globalErrors).toEqual([first]);
  });

  it('goes as well when it is given and the field leaves in one batch', () => {
    const root = open(list({ items: row }), { rows: [{ v: 1 }, { v: 2 }] });
    root.batch(() => {
      applyFieldNodeFormErrors(root, [first, second], [], 'write');
      rows(root).remove(1);
    });
    expect(root.globalErrors).toEqual([first]);
  });
});

describe('a list given after a field left or let go of its error', () => {
  const issue = { dataPath: '/rows/1', message: 'X' };
  const giveForm = (root: FieldNode) =>
    applyFieldNodeFormErrors(root, [issue], [issue], 'write');
  const giveRoot = (root: FieldNode) => root.setExternalErrors([issue]);
  it.each([
    { how: 'the form is given it again', first: (root: FieldNode) => rows(root).remove(1), give: giveForm },
    { how: 'the form is given it again while the field stands elsewhere', first: (root: FieldNode) => rows(root).remove(0), give: giveForm },
    { how: 'the root is given it', first: (root: FieldNode) => rows(root).remove(1), give: giveRoot },
    { how: 'the field let go of it', first: (root: FieldNode) => root.find('/rows/1')!.setExternalErrors([]), give: giveRoot },
  ])('keeps it, in one batch and apart: $how', ({ first, give }) => {
    for (const isJoined of [false, true]) {
      const root = open(list({ items: number }), { rows: [1, 2] });
      applyFieldNodeFormErrors(root, [issue], [], 'load');
      const change = () => {
        first(root);
        give(root);
      };
      if (isJoined) root.batch(change);
      else change();
      expect(root.globalErrors).toEqual([issue]);
    }
  });
});

it('the root holds no error that was cleared in the batch that gave it to a field, as apart', () => {
  const issue = { dataPath: '/rows/1', message: 'X' };
  for (const clear of [
    (root: FieldNode) => root.clearExternalErrors(),
    (root: FieldNode) => root.setExternalErrors([]),
  ])
    for (const isJoined of [false, true]) {
      const root = open(list({ items: number }), { rows: [1, 2] });
      const change = () => {
        root.find('/rows/1')!.setExternalErrors([issue]);
        clear(root);
      };
      if (isJoined) root.batch(change);
      else change();
      expect(root.globalErrors).toEqual([]);
      expect(root.find('/rows/1')!.errors).toEqual([issue]);
    }
});

it.each([
  { how: 'none', gives: false },
  { how: 'the same ones', gives: true },
])('the next errors of a form, $how, take back what a row was given before it moved and the form was rebuilt', ({ gives }) => {
  const schema = list({ items: number });
  const errors = [{ dataPath: '/rows/1', message: 'X' }];
  const root = open(schema, { rows: [1, 2] });
  const next = open(schema, { rows: [2, 3] });
  applyFieldNodeFormErrors(root, errors, [], 'load');
  rows(root).remove(0);
  adoptFieldNodeTree(root, next);
  expect(next.find('/rows/0')!.errors).toEqual(errors);
  applyFieldNodeFormErrors(next, gives ? errors : [], errors, 'write');
  expect(next.find('/rows/0')!.errors).toEqual([]);
  expect(next.find('/rows/1')!.errors).toEqual(gives ? errors : []);
  expect(next.globalErrors).toEqual(gives ? errors : []);
});

it('a field that left in an open batch hands no error to the form that replaces its own', () => {
  const schema = list({ items: number });
  const root = open(schema, { rows: [1, 2] });
  const next = open(schema, { rows: [3] });
  const issue = { dataPath: '/rows/0', message: 'X' };
  root.find('/rows/0')!.setExternalErrors([issue]);
  root.batch(() => {
    rows(root).remove(0);
    adoptFieldNodeTree(root, next);
  });
  expect(next.find('/rows/0')!.errors).toEqual([]);
  expect(next.globalErrors).toEqual([]);
});
