import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { FieldNode } from '@/schema-form/core/surface';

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
