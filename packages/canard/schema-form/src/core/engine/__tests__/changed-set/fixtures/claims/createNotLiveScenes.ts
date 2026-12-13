import { mountForm } from '../corpus/mountForm';
import type { CorpusRoot, CorpusScene, CorpusStep } from '../corpus/types';
import { writeAt } from '../corpus/writeAt';

/**
 * A step that writes a property of the root's object value: through the node when it is mounted,
 * else by writing the root with that property replaced, because a not live field has no node.
 * @param key - Property of the root
 * @param value - Written input
 * @returns A labelled corpus step
 */
function writeProperty(key: string, value: unknown): CorpusStep {
  return [
    `/${key} <- ${JSON.stringify(value)} (through the root when /${key} has no node)`,
    (root: CorpusRoot) => {
      const node = root.find(`/${key}`);
      if (node) node.setValue(value);
      else root.setValue({ ...Object(root.value), [key]: value });
    },
  ];
}

/**
 * The five scenes of section E of the proof `review-s3-binding-agy-answer.md` (E5 is a list of
 * existing scenes, so it is not built here), each as written there with `type` added to every
 * container, plus the gated-union and shared-slot shapes its sections D and E name.
 * @returns The scenes by key
 */
export function createNotLiveScenes(): Readonly<Record<string, CorpusScene>> {
  return {
    E1: {
      name: 'E1 a not live /box/g under a live /box that no write names, loaded in three Solves',
      mount: () =>
        mountForm(
          {
            type: 'object',
            properties: {
              a: { type: 'number', default: 1 },
              b: { type: 'number', default: 1 },
              box: {
                type: 'object',
                properties: {
                  k: { type: 'number' },
                  g: { type: 'string', controls: { active: '../k === 1' } },
                },
              },
            },
          },
          { box: { k: 0 } },
        ),
      steps: [],
    },
    E2: {
      name: 'E2 a not live /c/g that departs when the default of /on closes /c to terminal',
      mount: () =>
        mountForm(
          {
            type: 'object',
            properties: {
              a: { type: 'number', default: 1 },
              on: { type: 'boolean', default: true },
              c: {
                type: 'object',
                properties: {
                  g: { type: 'string', controls: { active: 'false' } },
                },
                allOf: [
                  {
                    controls: { active: '../on' },
                    options: { terminal: true },
                  },
                ],
              },
            },
          },
          {},
        ),
      steps: [],
    },
    E3: {
      name: 'E3 a skipped $ref descendant /ref/leaf that becomes allocatable',
      mount: () =>
        mountForm(
          {
            type: 'object',
            $defs: {
              n: {
                type: 'object',
                properties: {
                  leaf: { type: 'string', controls: { active: 'false' } },
                },
              },
            },
            properties: {
              a: { type: 'number' },
              ref: { $ref: '#/$defs/n', controls: { active: 'false' } },
            },
          },
          { a: 0 },
        ),
      steps: [writeAt('/a', 1), writeProperty('ref', {}), writeAt('/a', 2)],
    },
    E4: {
      name: 'E4 a new item under a not live array /arr, then an unrelated write',
      mount: () =>
        mountForm(
          {
            type: 'object',
            properties: {
              on: { type: 'boolean' },
              arr: {
                type: 'array',
                items: { type: 'string' },
                controls: { active: '../on' },
              },
              x: { type: 'number' },
            },
          },
          { on: false, arr: ['a'], x: 0 },
        ),
      steps: [writeProperty('arr', ['a', 'b']), writeAt('/x', 1)],
    },
    E4b: {
      name: 'E4b a gated oneOf switched while its parent /u is gated off',
      mount: () =>
        mountForm(
          {
            type: 'object',
            properties: {
              on: { type: 'boolean' },
              sel: { type: 'number' },
              u: {
                type: 'object',
                controls: { active: '../on' },
                oneOf: [
                  {
                    properties: { p: { type: 'string' } },
                    controls: { active: '../sel === 1' },
                  },
                  {
                    properties: { q: { type: 'number' } },
                    controls: { active: '../sel === 2' },
                  },
                ],
              },
            },
          },
          { on: false, sel: 1, u: {} },
        ),
      steps: [writeAt('/sel', 2), writeAt('/sel', 1), writeAt('/on', true)],
    },
    C4: {
      name: 'C4 one property /u/p in two gated oneOf branches, not live in the first and live in the second',
      mount: () =>
        mountForm(
          {
            type: 'object',
            properties: {
              sel: { type: 'number' },
              u: {
                type: 'object',
                oneOf: [
                  {
                    properties: {
                      p: { type: 'string', controls: { active: 'false' } },
                    },
                    controls: { active: '../sel === 1' },
                  },
                  {
                    properties: { p: { type: 'string' } },
                    controls: { active: '../sel === 2' },
                  },
                ],
              },
            },
          },
          { sel: 1, u: {} },
        ),
      steps: [writeAt('/sel', 2), writeAt('/sel', 1)],
    },
  };
}

/**
 * The cost form of C5: m not live fields under a live `/box`, two defaults so that the load takes
 * three Solves, and an unrelated live leaf `/x`.
 * @param size - m, the number of not live fields
 * @returns The scene: the load, then two writes of `/x`
 */
export function createNotLiveCostScene(size: number): CorpusScene {
  const gated: Record<string, object> = {};
  for (let index = 0; index < size; index++)
    gated[`g${index}`] = { type: 'string', controls: { active: '../k === 1' } };
  return {
    name: `C5 ${size} not live fields under /box`,
    mount: () =>
      mountForm(
        {
          type: 'object',
          properties: {
            a: { type: 'number', default: 1 },
            b: { type: 'number', default: 1 },
            x: { type: 'number' },
            box: {
              type: 'object',
              properties: { k: { type: 'number' }, ...gated },
            },
          },
        },
        { x: 0, box: { k: 0 } },
      ),
    steps: [writeAt('/x', 1), writeAt('/x', 2)],
  };
}
