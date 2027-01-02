import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';

const number = { type: 'number' };
const open = { type: 'object' };
/** The events of one operation are delivered in a microtask of their own. */
const deliver = () => new Promise((resolve) => setTimeout(resolve));

/** Open a form whose `w` watches a place in `k`, and tell what a write changes: the objects that `k` and the form show, and the events. */
async function watchWrite(k: object, watched: string, before: unknown, run: (root: ReturnType<typeof nodeFromJSONSchema>) => void) {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        k,
        w: { ...number, controls: { watch: [watched] } },
        h: { ...number, controls: { inject: (value: unknown) => (value === 1 ? { '../k': turn(before) } : undefined) } },
      },
    } as unknown as AuthoredSchema,
    defaultValue: { k: before } as never,
  });
  await deliver();
  const read = () => [root.find('/k')!.value, root.find('/k')!.outputValue];
  const shown = read();
  const events: string[] = [];
  for (const path of ['', '/k', '/k/0', '/w'])
    root.find(path)?.subscribe(({ type }) => events.push(`${path} ${type}`));
  run(root);
  await deliver();
  const after = read();
  return { isSame: after.every((value, at) => value === shown[at]), after, events };
}

/** Write the keys of a value in the opposite order, at every depth. */
const turn = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(turn);
  if (value === null || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).reverse().map(([key, held]) => [key, turn(held)]));
};

describe('a write that only turns the keys of a value', () => {
  it.each<[string, object, string, unknown]>([
    ['an object', open, '../k', { a: 1, b: 2 }],
    ['a list of objects', { type: 'array', items: open }, '../k/0', [{ a: 1, b: 2 }, { c: 3 }]],
    ['a list without items', { type: 'array' }, '../k/0', [{ a: 1, b: { c: 2, d: 3 } }]],
    ['a list whose rows have fields', { type: 'array', items: { ...open, properties: { a: number } } }, '../k/0', [{ a: 1, b: 2, c: 3 }]],
    ['an object around a list', { ...open, properties: { l: { type: 'array', items: open } } }, '../k/l/0', { l: [{ a: 1, b: 2 }] }],
  ])('changes nothing in %s', async (_, k, watched, before) => {
    const { isSame, events } = await watchWrite(k, watched, before, (root) => root.find('/k')!.setValue(turn(before) as never));
    expect({ isSame, events }).toEqual({ isSame: true, events: [] });
  });

  it.each<[string, object]>([
    ['without fields', open],
    ['with a hidden field', { ...open, properties: { x: { ...number, controls: { active: '/h === 5' } } } }],
  ])('changes nothing in a list of rows %s that a handler gives', async (_, items) => {
    const { isSame, events } = await watchWrite({ type: 'array', items }, '../k/0', [{ a: 1, b: 2 }], (root) => root.find('/h')!.setValue(1 as never));
    // The form itself has another value: that of `h`.
    expect({ isSame, events: events.filter((event) => event.startsWith('/')) }).toEqual({ isSame: true, events: [] });
  });

  it('takes the new order where another value changes with it', async () => {
    const { after } = await watchWrite({ type: 'array', items: open }, '../k/0', [{ a: 1, b: 2 }], (root) =>
      root.find('/k')!.setValue([{ b: 3, a: 1 }] as never),
    );
    expect(after.map((value) => JSON.stringify(value))).toEqual(['[{"b":3,"a":1}]', '[{"b":3,"a":1}]']);
  });
});
