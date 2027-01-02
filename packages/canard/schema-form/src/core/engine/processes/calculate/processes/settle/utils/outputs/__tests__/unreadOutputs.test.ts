import { beforeEach, expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { isArrayNode } from '@/schema-form/core/surface';

import type * as publishing from '../../../wave/utils/publish/publishOutput';
import * as readers from '../../queue/hasReaders';

const built = vi.hoisted(() => ({ count: 0 }));
vi.mock('../../../wave/utils/publish/publishOutput', async (load) => {
  const { publishOutput } = await load<typeof publishing>();
  return {
    publishOutput: (...call: Parameters<typeof publishOutput>) => {
      built.count++;
      return publishOutput(...call);
    },
  };
});

const NUMBER = { type: 'number' } as const;
/** A formula in a row of `readers` reads the list of the first row of `outer`, and nothing else reads an output. */
const mount = () =>
  nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        outer: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              inner: {
                type: 'array',
                items: { type: 'object', properties: { v: NUMBER } },
              },
            },
          },
        },
        readers: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              d: {
                ...NUMBER,
                controls: { derived: '((/outer/0/inner) || []).length' },
              },
            },
          },
        },
      },
    },
    defaultValue: {
      outer: [{ inner: [{ v: 1 }] }, { inner: [{ v: 2 }] }],
      readers: [{}],
    },
  });
type Root = ReturnType<typeof mount>;
const readList = (root: Root, path: string) => {
  const node = root.find(path);
  if (!node || !isArrayNode(node)) throw new Error('Expected an array');
  return node;
};
const write = (root: Root, row: number) =>
  root.find('/outer/' + row + '/inner/0/v')?.setValue(9);

beforeEach(() => {
  built.count = 0;
});

it('checks the path to one reader in linear work during a deep output change', () => {
  const depth = 48;
  const next = { $ref: '#/$defs/node' } as const;
  let top: object | null = null;
  for (let x = 0; x < depth; x++) top = { x, next: top };
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        top: next,
        seen: { ...NUMBER, controls: { derived: '((/top) || {}).x' } },
      },
      $defs: {
        node: { type: ['object', 'null'], properties: { x: NUMBER, next } },
      },
    },
    defaultValue: { top },
  });
  const leaf = root.find('/top' + '/next'.repeat(depth - 1) + '/x')!;
  const probe = vi.spyOn(readers, 'hasReaders');
  built.count = 0;
  try {
    leaf.setValue(88);
    expect(built.count).toBe(depth);
    expect(probe.mock.calls.length).toBeGreaterThanOrEqual(depth);
    expect(probe.mock.calls.length).toBeLessThanOrEqual(4 * depth);
  } finally {
    probe.mockRestore();
  }
});

it('publishes only the instance whose recursive shell is read', () => {
  const next = { $ref: '#/$defs/node' } as const;
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        top: next,
        other: next,
        seen: { ...NUMBER, controls: { derived: '((/top/next) || {}).x' } },
      },
      $defs: {
        node: { type: ['object', 'null'], properties: { x: NUMBER, next } },
      },
    },
    defaultValue: {
      top: { next: { x: 2, next: null } },
      other: { next: { x: 3, next: null } },
    },
  });
  built.count = 0;
  root.find('/other/next/x')!.setValue(6);
  expect(root.find('/other/next/x')!.value).toBe(6);
  expect(built.count).toBe(0);
  root.find('/top/next/x')!.setValue(8);
  expect(built.count).toBeGreaterThan(0);
  expect(root.find('/seen')!.value).toBe(8);
});

it.each<[string, (root: Root) => unknown, number]>([
  ['the list a formula reads', (root) => write(root, 0), 2],
  ['the list of another row', (root) => write(root, 1), 0],
])('builds outputs for a write into %s', (_, act, count) => {
  const root = mount();
  built.count = 0;
  void act(root);
  // The row that changed and the list around it.
  expect(built.count).toBe(count);
});

it('builds as much for a row at the end that is read, however long the rows before it are', () => {
  const [short, long] = [1, 5].map((length) => {
    const row = {
      type: 'object',
      properties: { inner: { type: 'array', items: NUMBER } },
    } as const;
    const root = nodeFromJSONSchema({
      jsonSchema: {
        type: 'object',
        properties: {
          outer: {
            type: 'array',
            items: {
              type: 'object',
              properties: { rows: { type: 'array', items: row } },
            },
            options: { omitTrailingEmpty: true },
          },
          see: {
            ...NUMBER,
            default: 1,
            controls: { active: '/outer/1 !== undefined' },
          },
        },
      },
      defaultValue: {
        outer: [{ rows: Array.from({ length }, () => ({ inner: [1] })) }],
      },
    });
    built.count = 0;
    void readList(root, '/outer').push({ rows: [{ inner: [2] }] });
    expect(root.find('/see')?.value).toBe(1);
    void readList(root, '/outer').pop();
    expect(root.find('/see')).toBeNull();
    return built.count;
  });
  expect(long).toBe(short);
});

it('builds as little for rows that move between read places, in whichever order the places are declared', () => {
  const row = {
    type: 'object',
    properties: { inner: { type: 'array', items: NUMBER } },
  } as const;
  const see = (place: number) => ({
    ['see' + place]: {
      ...NUMBER,
      controls: { active: '/outer/' + place + ' !== undefined' },
    },
  });
  const counts = [
    { ...see(0), ...see(1) },
    { ...see(1), ...see(0) },
  ].flatMap((readers) =>
    [2, 8].map((length) => {
      const rows = Array.from({ length }, () => ({ inner: [1] }));
      const root = nodeFromJSONSchema({
        jsonSchema: {
          type: 'object',
          properties: {
            outer: {
              type: 'array',
              items: {
                type: 'object',
                properties: { rows: { type: 'array', items: row } },
              },
            },
            ...readers,
          },
        },
        defaultValue: { outer: [{ rows }, { rows }] },
      });
      built.count = 0;
      void readList(root, '/outer').insert(0, { rows: [] });
      return built.count;
    }),
  );
  expect(counts[0]).toBeGreaterThan(0);
  expect(counts).toEqual(counts.map(() => counts[0]));
});

it.each<[string, (root: Root) => unknown]>([
  ['a write', (root) => write(root, 0)],
  [
    'a row that takes the place that was read',
    (root) => readList(root, '/outer').insert(0, { inner: [{ v: 3 }] }),
  ],
])('builds no output for %s after the last reader left', (_, act) => {
  const root = mount();
  void readList(root, '/readers').remove(0);
  built.count = 0;
  void act(root);
  expect(built.count).toBe(0);
});
