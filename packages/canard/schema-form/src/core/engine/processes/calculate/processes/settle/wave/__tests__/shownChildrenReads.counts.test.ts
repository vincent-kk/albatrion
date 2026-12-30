import { expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';

const work = vi.hoisted(() => ({ visits: 0 }));
vi.mock('../../utils/lifetimes/readChildren', async (load) => {
  const { readChildren } = await load<typeof import('../../utils/lifetimes/readChildren')>();
  return {
    readChildren: (...given: Parameters<typeof readChildren>) =>
      new Proxy(readChildren(...given), {
        get(children, name) {
          if (typeof name === 'string' && /^\d+$/.test(name)) work.visits++;
          return Reflect.get(children, name);
        },
      }),
  };
});

/** Open an object whose fields all have a handler that reads something of the root, and count the children visited by one write. */
function countVisits(size: number, read: (root: Record<string, unknown>) => unknown): number {
  const seen: unknown[] = [];
  const inject = (_: unknown, { rootJSONSchema }: { rootJSONSchema: Record<string, unknown> }) => {
    seen.push(read(rootJSONSchema));
  };
  const names = Array.from({ length: size }, (_, at) => `f${at}`);
  const field = { type: 'number', controls: { inject } };
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      title: 'all',
      oneOf: [{ properties: Object.fromEntries(names.map((name) => [name, field])) }],
    } as unknown as AuthoredSchema,
    defaultValue: Object.fromEntries(names.map((name) => [name, 1])) as never,
  });
  seen.length = 0;
  work.visits = 0;
  root.find('/f0')!.setValue(2 as never);
  expect(seen).toEqual([read({ title: 'all', properties: Object.fromEntries(names.map((name) => [name, {}])) })]);
  return work.visits;
}

it('asks one child whether an object has any for a handler that reads only its title', () => {
  const counts = [32, 64, 128].map((size) => countVisits(size, ({ title }) => title));
  expect(new Set(counts).size).toBe(1);
});

it('visits every child for a handler that reads their names', () => {
  const read = ({ properties }: Record<string, unknown>) => Object.keys(properties as object);
  const [few, more] = [32, 64].map((size) => countVisits(size, read));
  expect(more - few).toBeGreaterThanOrEqual(32);
});
