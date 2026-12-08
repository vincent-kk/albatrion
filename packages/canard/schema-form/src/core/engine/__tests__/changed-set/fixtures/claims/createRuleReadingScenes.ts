import { sourceEngine } from '../../../scale-table/fixtures/sourceEngine';
import { mountForm } from '../corpus/mountForm';
import type { CorpusScene } from '../corpus/types';
import { requireAt, writeAt } from '../corpus/writeAt';
import { catchingThrow } from './createFailureScenes';

/** Throws below 2, so a formula that reads 1 fails at its first evaluation. */
const check = (value: number) => {
  if (value < 2) throw new Error('below 2');
  return value;
};

/** The recursive node of prover scene 5c: a level formula and a next place gated on it. */
const levelNode = {
  type: 'object',
  properties: {
    level: { type: 'number', controls: { derived: '../../level - 1' } },
    next: { $ref: '#/$defs/node', controls: { active: '../level > 0' } },
  },
} as const;

/**
 * Scenes for the readings R1 to R11 of the slice 6 rule (design-changed-set-slice-6-rule.md
 * section 8) that no earlier scene file builds, each named by its reading.
 * @returns The scenes by reading
 */
export function createRuleReadingScenes(): Readonly<Record<string, CorpusScene>> {
  return {
    R1: {
      name: 'R1 a recursive tree whose depth a write sets: deeper, shallower, deeper again, then an unrelated write',
      mount: () =>
        mountForm(
          {
            type: 'object',
            $defs: { node: levelNode },
            properties: {
              depth: { type: 'number' },
              other: { type: 'number' },
              node: {
                $ref: '#/$defs/node',
                allOf: [{ properties: { level: { controls: { derived: '../../depth' } } } }],
              },
            },
          },
          { depth: 2, node: {} },
        ),
      steps: [writeAt('/depth', 3), writeAt('/depth', 1), writeAt('/depth', 3), writeAt('/other', 1)],
    },
    R2: {
      name: 'R2 a visible flag of /box/f authored in the fields group of /box, hosted there, reads the context',
      mount: () =>
        mountForm(
          {
            type: 'object',
            properties: {
              a: { type: 'number' },
              box: {
                type: 'object',
                properties: { f: { type: 'string' }, g: { type: 'string' } },
                controls: { fields: [{ targets: ['f'], controls: { visible: '@.shown' } }] },
              },
            },
          },
          { a: 0, box: { f: '', g: '' } },
          { shown: true },
        ),
      steps: [
        writeAt('/a', 1),
        ['context { shown: false }', (root) => sourceEngine.setContext!(root, { shown: false })],
        ['context { shown: true }', (root) => sourceEngine.setContext!(root, { shown: true })],
      ],
    },
    R2b: {
      name: 'R2b the same fields-group flag one level deeper, under /outer, with a write beside /box',
      mount: () =>
        mountForm(
          {
            type: 'object',
            properties: {
              a: { type: 'number' },
              outer: {
                type: 'object',
                properties: {
                  b: { type: 'number' },
                  box: {
                    type: 'object',
                    properties: { f: { type: 'string' }, g: { type: 'string' } },
                    controls: { fields: [{ targets: ['f'], controls: { visible: '@.shown' } }] },
                  },
                },
              },
            },
          },
          { a: 0, outer: { b: 0, box: { f: '', g: '' } } },
          { shown: true },
        ),
      steps: [
        writeAt('/a', 1),
        writeAt('/outer/b', 1),
        ['context { shown: false }', (root) => sourceEngine.setContext!(root, { shown: false })],
        ['context { shown: true }', (root) => sourceEngine.setContext!(root, { shown: true })],
      ],
    },
    R3: {
      name: 'R3 a load of three Solves (two defaults) beside a gated-off, never-held field /g',
      mount: () =>
        mountForm(
          {
            type: 'object',
            properties: {
              k: { type: 'number' },
              a: { type: 'number', default: 1 },
              b: { type: 'number', default: 1 },
              g: { type: 'string', controls: { active: '../k === 1' } },
            },
          },
          { k: 0 },
        ),
      steps: [writeAt('/k', 2)],
    },
    R5: {
      name: 'R5 a formula that throws at its first evaluation (gated on), then an unrelated write',
      mount: () =>
        mountForm(
          {
            type: 'object',
            properties: {
              on: { type: 'boolean' },
              a: { type: 'number' },
              b: { type: 'number' },
              d: { type: 'number', controls: { active: '../on', derived: '@.check(../a)' } },
            },
          },
          { on: false, a: 1, b: 0 },
          { check },
        ),
      steps: [catchingThrow(writeAt('/on', true)), catchingThrow(writeAt('/b', 1)), catchingThrow(writeAt('/b', 2))],
    },
    R6: {
      name: 'R6 a terminal host between two fields opens, then two unrelated writes',
      mount: () =>
        mountForm(
          {
            type: 'object',
            properties: {
              on: { type: 'boolean' },
              before: { type: 'string' },
              host: {
                type: 'object',
                properties: { k: { type: 'string', default: 'd' } },
                allOf: [{ controls: { active: '../on' }, options: { terminal: true } }],
              },
              after: { type: 'string' },
            },
          },
          { on: true, before: 'b', host: {}, after: 'c' },
        ),
      steps: [writeAt('/on', false), writeAt('/before', 'x'), writeAt('/after', 'y')],
    },
    R8: {
      name: 'R8 a subtree reset of /scope with an inject host /z outside it',
      mount: () =>
        mountForm(
          {
            type: 'object',
            properties: {
              scope: { type: 'object', properties: { x: { type: 'number' }, y: { type: 'number' } } },
              z: { type: 'number', controls: { injectTo: (value: unknown) => ({ '../copyZ': value }) } },
              copyZ: { type: 'number' },
              other: { type: 'number' },
            },
          },
          { scope: { x: 1, y: 2 }, z: 1, other: 0 },
        ),
      steps: [
        writeAt('/scope', { x: 5 }),
        ['/scope resetSubtree()', (root) => requireAt(root, '/scope').resetSubtree!()],
        writeAt('/other', 1),
      ],
    },
    R11a: {
      name: "R11a a dormant object layout of a union whose property '0' a gate types number",
      mount: () =>
        mountForm(
          {
            type: 'object',
            properties: {
              k: { type: 'number' },
              m: {
                type: ['object', 'array'],
                properties: {
                  '0': {
                    type: ['string', 'number'],
                    allOf: [{ controls: { active: '../../k === 1' }, type: 'number' }],
                  },
                },
                items: { type: 'string' },
              },
            },
          },
          { k: 0, m: ['b'] },
        ),
      steps: [writeAt('/k', 1), writeAt('/k', 0)],
    },
    R11b: {
      name: 'R11b a stored value under a not live recursive place whose type the context changes',
      mount: () =>
        mountForm(
          {
            type: 'object',
            $defs: {
              node: {
                type: 'object',
                properties: {
                  tag: {
                    type: ['string', 'number'],
                    allOf: [{ controls: { active: '@.isNumber' }, type: 'number' }],
                  },
                  next: { $ref: '#/$defs/node', controls: { active: '../tag === "x"' } },
                },
              },
            },
            properties: { node: { $ref: '#/$defs/node' } },
          },
          { node: { tag: 'y', next: { tag: 'v', next: { tag: 'w' } } } },
          { isNumber: false },
        ),
      steps: [
        ['context { isNumber: true }', (root) => sourceEngine.setContext!(root, { isNumber: true })],
        ['context { isNumber: false }', (root) => sourceEngine.setContext!(root, { isNumber: false })],
      ],
    },
  };
}
