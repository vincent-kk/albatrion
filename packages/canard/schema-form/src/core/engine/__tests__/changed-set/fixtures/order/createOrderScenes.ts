import { mountForm } from '../corpus/mountForm';
import type { CorpusScene } from '../corpus/types';
import { requireAt, writeAt } from '../corpus/writeAt';

/** An item whose `v` copies itself to `w` by injection and whose `d` is a formula over `v`. */
const item = {
  type: 'object',
  properties: {
    v: {
      type: 'number',
      controls: { injectTo: (value: unknown) => ({ '../w': value }) },
    },
    w: { type: 'number' },
    d: { type: 'number', controls: { derived: '../v + 1' } },
  },
} as const;

/**
 * The two forms design 4 scene b adds to corpus K: a list of objects two levels deep and a
 * mixed container (a tuple with a fixed prefix and a tail template, beside named properties).
 * Every leaf object carries an injection and a formula, so injects, derived advances and
 * lineage advances have members at several levels.
 * @returns The scenes
 */
export function createOrderScenes(): CorpusScene[] {
  const nested = {
    type: 'object',
    properties: {
      outer: {
        type: 'array',
        items: {
          type: 'object',
          properties: { inner: { type: 'array', items: item } },
        },
      },
    },
  } as const;
  const mixed = {
    type: 'object',
    properties: {
      first: item,
      tuple: {
        type: 'array',
        prefixItems: [item, { type: 'string' }],
        items: item,
      },
      last: item,
    },
  } as const;
  return [
    {
      name: 'order list of objects two levels deep',
      mount: () =>
        mountForm(nested, {
          outer: [{ inner: [{ v: 1 }, { v: 2 }] }, { inner: [{ v: 3 }] }],
        }),
      steps: [
        writeAt('/outer/1/inner/0/v', 4),
        [
          'insert(0) at /outer/0/inner',
          (root) => requireAt(root, '/outer/0/inner').insert?.(0, { v: 5 }),
        ],
        [
          'insert(0) at /outer',
          (root) =>
            requireAt(root, '/outer').insert?.(0, { inner: [{ v: 6 }] }),
        ],
      ],
    },
    {
      name: 'order mixed tuple and named properties',
      mount: () =>
        mountForm(mixed, {
          first: { v: 1 },
          tuple: [{ v: 2 }, 's', { v: 3 }, { v: 4 }],
          last: { v: 5 },
        }),
      steps: [
        writeAt('/tuple/3/v', 7),
        [
          'insert(2) at /tuple',
          (root) => requireAt(root, '/tuple').insert?.(2, { v: 8 }),
        ],
      ],
    },
  ];
}
