import { mountForm } from '../corpus/mountForm';
import type { CorpusScene } from '../corpus/types';
import { writeAt } from '../corpus/writeAt';
import { catchingThrow } from './createFailureScenes';

/** The recursive node of rule reading scene R1: a level formula and a next place gated on it. */
const levelNode = {
  type: 'object',
  properties: {
    level: { type: 'number', controls: { derived: '../../level - 1' } },
    next: { $ref: '#/$defs/node', controls: { active: '../level > 0' } },
  },
} as const;

/** Rule reading scene R1's form, with a diverging loop that `/on` turns on. */
const recursiveTree = {
  type: 'object',
  $defs: { node: levelNode },
  properties: {
    depth: { type: 'number' },
    other: { type: 'number' },
    on: { type: 'boolean' },
    x: { type: 'number', controls: { derived: '../on ? (../y ?? 0) + 1 : 0' } },
    y: { type: 'number', controls: { derived: '../on ? (../x ?? 0) + 1 : 0' } },
    node: {
      $ref: '#/$defs/node',
      allOf: [
        { properties: { level: { controls: { derived: '../../depth' } } } },
      ],
    },
  },
} as const;

/** Scene s2c of corpus K with an unrelated leaf `/x`. */
const closingBranch = {
  type: 'object',
  properties: {
    on: { type: 'boolean' },
    x: { type: 'number' },
    c: {
      type: 'object',
      properties: { k: { type: 'string' } },
      allOf: [{ controls: { active: '../on' }, options: { terminal: true } }],
    },
  },
} as const;

const leaves = Object.fromEntries(
  Array.from({ length: 64 }, (_, index) => [`f${index}`, { type: 'string' }]),
);

/**
 * The scenes X2 to X6 of design-s3-kept-and-close.md section 8, built as its text gives them.
 * @returns The scenes by name
 */
export function createPresenceScenes(): Readonly<Record<string, CorpusScene>> {
  return {
    X2: {
      name: 'X2 a grandchild under a kept parent of a closed grandparent',
      mount: () =>
        mountForm(
          {
            type: 'object',
            properties: {
              on: { type: 'boolean' },
              c: {
                type: 'object',
                properties: {
                  m: { type: 'object', properties: { k: { type: 'string' } } },
                },
                allOf: [
                  {
                    controls: { active: '../on' },
                    options: { terminal: true },
                  },
                ],
              },
              x: { type: 'number' },
            },
          },
          { on: false, c: { m: { k: 'a' } } },
        ),
      steps: [writeAt('/on', true), writeAt('/x', 1), writeAt('/on', false)],
    },
    X3: {
      name: 'X3 s2c, two writes to an unrelated leaf while /c stays closed, then reopen',
      mount: () => mountForm(closingBranch, { on: false, x: 0, c: { k: 'a' } }),
      steps: [
        writeAt('/on', true),
        writeAt('/x', 1),
        writeAt('/x', 2),
        writeAt('/on', false),
      ],
    },
    X4: {
      name: 'X4 a union u (string or array of string) beside 64 leaves, switched by writes to /u',
      mount: () =>
        mountForm(
          {
            type: 'object',
            properties: {
              ...leaves,
              u: { type: ['string', 'array'], items: { type: 'string' } },
            },
          },
          { u: ['a', 'b'] },
        ),
      steps: [writeAt('/u', 's'), writeAt('/u', ['c']), writeAt('/f0', 'v')],
    },
    X5: {
      name: 'X5 a converging loop whose value opens /g at 1 and closes it from 2 on, inside one layout',
      mount: () =>
        mountForm(
          {
            type: 'object',
            properties: {
              on: { type: 'boolean' },
              a: {
                type: 'number',
                controls: {
                  derived:
                    '../on ? ((../b ?? 0) < 3 ? (../b ?? 0) + 1 : 3) : 0',
                },
              },
              b: { type: 'number', controls: { derived: '../a' } },
              g: {
                type: 'object',
                properties: { k: { type: 'string' } },
                controls: { active: '../a === 1' },
              },
            },
          },
          { on: false, g: { k: 'a' } },
        ),
      steps: [writeAt('/on', true), writeAt('/on', false)],
    },
    X6d3: {
      name: 'X6 R1 loaded at depth 3: shallower, deeper again, an unrelated write',
      mount: () => mountForm(recursiveTree, { depth: 3, on: false, node: {} }),
      steps: [writeAt('/depth', 1), writeAt('/depth', 3), writeAt('/other', 1)],
    },
    X6d4: {
      name: 'X6 R1 loaded at depth 4: shallower, deeper again, an unrelated write',
      mount: () => mountForm(recursiveTree, { depth: 4, on: false, node: {} }),
      steps: [writeAt('/depth', 1), writeAt('/depth', 4), writeAt('/other', 1)],
    },
    X6failed: {
      name: 'X6 R1 with the depth write in the Solve after a failed Solve',
      mount: () => mountForm(recursiveTree, { depth: 2, on: false, node: {} }),
      steps: [
        writeAt('/depth', 3),
        catchingThrow(writeAt('/on', true)),
        catchingThrow([
          '/on <- false and /depth <- 1 in one batch',
          (root) =>
            root.batch!(() => {
              root.find('/on')!.setValue(false);
              root.find('/depth')!.setValue(1);
            }),
        ]),
        writeAt('/other', 1),
      ],
    },
  };
}
