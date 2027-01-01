import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { type FieldNode, FieldNodeEventType } from '@/schema-form/core/surface';
import { SetValueOption } from '@/schema-form/core/surface/type';

const number = { type: 'number' };
const object = { type: ['number', 'object'], properties: { x: number } };
const list = { type: ['string', 'array'], items: number };

/** Open a form whose validator finds fault with one place, whatever the value is. */
const openInvalid = async (p: object, value: unknown, dataPath: string) => {
  const issue = { dataPath, message: 'invalid' };
  let count = 0;
  const root = nodeFromJSONSchema({
    jsonSchema: { type: 'object', properties: { p } },
    defaultValue: { p: value },
    validator: {
      compile: () => () => {
        count++;
        return [issue];
      },
      compileGuard: () => () => true,
    },
  } as unknown as Parameters<
    typeof nodeFromJSONSchema
  >[0]) as unknown as FieldNode;
  await root.validate();
  const asked = count;
  const listOwners = () => {
    const errors = (path: string) =>
      root.find(path)?.errors.length ? [path] : [];
    return [...errors('/p'), ...errors(dataPath)];
  };
  return { root, listOwners, countRuns: () => count - asked };
};
const write = (root: FieldNode, value: unknown) =>
  root.find('/p')?.setValue(value as never);

it.each([
  ['an object', object, 1, { x: 2 }, '/p/x'],
  ['a list', list, 'a', [2], '/p/0'],
] as const)(
  'gives an error that a node of several kinds keeps to the child that appears with %s, and back',
  async (_name, field, scalar, container, path) => {
    const { root, listOwners, countRuns } = await openInvalid(field, scalar, path);
    const node = root.find('/p');
    expect(listOwners()).toEqual(['/p']);
    write(root, container);
    expect(root.find('/p')).toBe(node);
    expect(listOwners()).toEqual([path]);
    write(root, scalar);
    expect(listOwners()).toEqual(['/p']);
    // Another place for a verdict is no reason to ask for another one.
    expect(countRuns()).toBe(0);
  },
);

it('tells a subscriber of the node that its errors have gone to the child', async () => {
  const { root } = await openInvalid(object, 1, '/p/x');
  const seen: number[] = [];
  root.find('/p')?.subscribe(() => seen.push(root.find('/p')?.errors.length ?? -1));
  write(root, { x: 2 });
  expect(seen.at(-1)).toBe(0);
  expect(root.find('/p/x')?.errors).toHaveLength(1);
});

/** Open a form whose validator answers by the value it is asked for. */
const openJudged = (
  properties: object,
  value: object,
  judge: (value: Record<string, unknown>) => readonly string[],
) => {
  let count = 0;
  const root = nodeFromJSONSchema({
    jsonSchema: { type: 'object', properties },
    defaultValue: value,
    validator: {
      compile: () => (asked: Record<string, unknown>) => {
        count++;
        return judge(asked).map((dataPath) => ({ dataPath, message: dataPath }));
      },
      compileGuard: () => () => true,
    },
  } as unknown as Parameters<
    typeof nodeFromJSONSchema
  >[0]) as unknown as FieldNode;
  const listShown = () => {
    const shown: Record<string, string[]> = {};
    const visit = (node: FieldNode) => {
      const all = [...node.errors, ...node.unboundErrors];
      if (node !== root && all.length)
        shown[node.path] = all.map(({ dataPath }) => dataPath);
      node.children?.forEach(visit);
    };
    visit(root);
    return shown;
  };
  return { root, listShown, countRuns: () => count };
};
const turning = { p: object, s: number };

it.each([
  [
    'shows no error of a field that the validation did not cover',
    turning,
    { p: 1, s: 1 },
    () => ['/p/x', '/s'],
    [['validate', '/p'], ['merge', { p: { x: 2 } }]],
    { '/p/x': ['/p/x'] },
  ],
  [
    'shows no unbound error of a field that the validation did not cover',
    { p: object, s: { type: 'object', properties: {} } },
    { p: 1, s: {} },
    () => ['/p/x', '/s/unknown'],
    [['validate', '/p'], ['merge', { p: { x: 2 } }]],
    { '/p/x': ['/p/x'] },
  ],
  [
    'leaves the error of another field that an earlier validation gave',
    turning,
    { p: 1, s: 1 },
    ({ s }: Record<string, unknown>) => (s === 1 ? ['/p/x', '/s'] : ['/p/x']),
    [['validate', ''], ['merge', { s: 2 }], ['validate', '/p'], ['merge', { p: { x: 2 } }]],
    { '/p/x': ['/p/x'], '/s': ['/s'] },
  ],
  [
    'moves an error although a later validation of another field found none',
    turning,
    { p: 1, s: 1 },
    ({ s }: Record<string, unknown>) => (s === 1 ? ['/p/x'] : []),
    [['validate', ''], ['merge', { s: 2 }], ['validate', '/s'], ['merge', { p: { x: 2 } }]],
    { '/p/x': ['/p/x'] },
  ],
  [
    'ends an error that nobody could show when the validation gave it, once some field edits its place',
    { p: { type: ['number', 'array'], items: number } },
    { p: [] },
    () => ['/p/0'],
    [['validate', '/p'], ['merge', { p: 2 }]],
    {},
  ],
  [
    'shows no error that a later validation of the field took back while it had no field',
    { p: { type: ['number', 'array'], items: number } },
    { p: 1 },
    ({ p }: Record<string, unknown>) => (p === 1 ? ['/p/0'] : []),
    [['validate', ''], ['merge', { p: [] }], ['validate', '/p'], ['merge', { p: 2 }]],
    {},
  ],
  [
    'keeps the order of the verdict although one field was judged again',
    { p: object },
    { p: { x: 1 } },
    () => ['/p/x', '/p'],
    [['validate', ''], ['validate', '/p/x'], ['merge', { p: 2 }]],
    { '/p': ['/p/x', '/p'] },
  ],
  [
    'shows no error at a field above the only one that was judged',
    { p: object },
    { p: { x: 1 } },
    () => ['/p/x'],
    [['validate', '/p/x'], ['merge', { p: 2 }]],
    {},
  ],
  [
    'gives the error that a node keeps to a row of the node that replaces it',
    {
      g: number,
      p: { anyOf: [{ type: ['number', 'string'] }, { type: 'array', items: number, controls: { active: '/g === 1' } }] },
    },
    { g: 0, p: 1 },
    () => ['/p/0'],
    [['validate', ''], ['merge', { g: 1, p: [4] }]],
    { '/p/0': ['/p/0'] },
  ],
  [
    'starts the row of a list that only a branch brings without the error nobody could show before',
    {
      g: number,
      p: { anyOf: [object, { items: number, controls: { active: '/g === 1' } }] },
    },
    { g: 0, p: 1 },
    () => ['/p/0'],
    [['validate', ''], ['merge', { g: 1, p: [4] }]],
    {},
  ],
] as const)(
  '%s, without asking the validator again',
  async (_name, properties, value, judge, steps, shown) => {
    const { root, listShown, countRuns } = openJudged(properties, value, judge);
    let asked = 0;
    for (const [verb, given] of steps)
      if (verb === 'merge') root.setValue(given as never, SetValueOption.Merge);
      else {
        await root.find(given)?.validate();
        asked++;
      }
    expect(listShown()).toEqual(shown);
    expect(countRuns()).toBe(asked);
  },
);

it('keeps with its row an error that a validation of the row alone gave', async () => {
  const { root, listShown } = openJudged(
    { rows: { type: 'array', items: object } },
    { rows: [1, 2] },
    () => ['/rows/1/x'],
  );
  await root.find('/rows/1')?.validate();
  const rows = root.find('/rows') as FieldNode & {
    remove(index: number): unknown;
  };
  // Another field is judged since, so the latest verdict of the form tells nothing of the row.
  await root.find('/rows/0')?.validate();
  rows.remove(0);
  root.find('/rows/0')?.setValue({ x: 3 } as never);
  expect(listShown()).toEqual({ '/rows/0/x': ['/rows/0/x'] });
});

const tuple = (first: object, rest: object | false) => ({
  rows: { type: 'array', prefixItems: [first], items: rest },
});

it.each([
  [
    'moves with an item that comes under another declaration without its field',
    tuple({ type: 'object', properties: {} }, object),
    [1, { x: 2 }],
    '/rows/1/x',
    ['remove', 0],
    { '/rows/0': ['/rows/0/x'] },
    ['/rows/0/x'],
  ],
  [
    'moves with an item that comes under another declaration as one value',
    tuple(number, object),
    [1, { x: 2 }],
    '/rows/1/x',
    ['remove', 0],
    { '/rows/0': ['/rows/0/x'] },
    ['/rows/0/x'],
  ],
  [
    'moves with an item that passes the last declared one',
    tuple(object, false),
    [{ x: 2 }],
    '/rows/0/x',
    ['insert', 0, 3],
    { '/rows': ['/rows/1/x'] },
    ['/rows/1/x'],
  ],
  [
    'moves with an item that comes back to a declared position',
    tuple(object, false),
    [3, { x: 2 }],
    '/rows/1/x',
    ['remove', 0],
    { '/rows/0/x': ['/rows/0/x'] },
    ['/rows/0/x'],
  ],
  [
    'moves with an item of a list that has no fields',
    { rows: { type: ['number', 'array'] } },
    [1, 2],
    '/rows/1',
    ['remove', 0],
    { '/rows': ['/rows/0'] },
    ['/rows/0'],
  ],
  [
    'ends with the items of a list that has no fields',
    { rows: { type: ['number', 'array'] } },
    [1, 2],
    '/rows/1',
    ['clear'],
    {},
    [],
  ],
] as const)(
  '%s',
  async (_name, properties, rows, path, [method, ...parameters], shown, global) => {
    const { root, listShown } = openJudged(properties, { rows }, () => [path]);
    await root.validate();
    const list = root.find('/rows') as unknown as Record<
      string,
      (...given: unknown[]) => unknown
    >;
    list[method](...parameters);
    expect(listShown()).toEqual(shown);
    expect(root.globalErrors.map(({ dataPath }) => dataPath)).toEqual(global);
  },
);

it('tells the form of a moved error only when its own list changes', async () => {
  const { root, listShown } = openJudged(
    { rows: { type: 'array', items: object }, s: number },
    { rows: [1, 2], s: 1 },
    ({ s }) => (s === 1 ? ['/rows/1'] : []),
  );
  await root.validate();
  root.find('/s')?.setValue(2 as never);
  await root.find('/s')?.validate();
  const heard: number[] = [];
  root.subscribe(({ type }) => void heard.push(type));
  (root.find('/rows') as FieldNode & { remove(index: number): unknown }).remove(0);
  expect(listShown()).toEqual({ '/rows/0': ['/rows/0'] });
  expect(root.globalErrors).toEqual([]);
  expect(heard.filter((type) => type & FieldNodeEventType.UpdateGlobalError)).toEqual([]);
});

it('shows a refused key once, at the object that refuses it or at the one above', async () => {
  const refused = { dataPath: '/p', message: 'extra', rejectedKey: 'extra' };
  const root = nodeFromJSONSchema({
    jsonSchema: { type: 'object', properties: { p: object } },
    defaultValue: { p: { x: 1 } },
    validator: { compile: () => () => [refused], compileGuard: () => () => true },
  } as unknown as Parameters<
    typeof nodeFromJSONSchema
  >[0]) as unknown as FieldNode;
  await root.validate();
  const read = () => [root.errors, root.find('/p')?.errors];
  expect(read()).toEqual([[], [refused]]);
  root.setValue({ p: 1 } as never, SetValueOption.Merge);
  expect(read()).toEqual([[refused], []]);
  root.setValue({ p: { x: 1 } } as never, SetValueOption.Merge);
  expect(read()).toEqual([[], [refused]]);
});
