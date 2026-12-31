import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { FieldNode } from '@/schema-form/core/surface';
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
    'gives it to the row of a list that only a branch brings',
    {
      g: number,
      p: { anyOf: [object, { items: number, controls: { active: '/g === 1' } }] },
    },
    { g: 0, p: 1 },
    () => ['/p/0'],
    [['validate', ''], ['merge', { g: 1, p: [4] }]],
    { '/p/0': ['/p/0'] },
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
