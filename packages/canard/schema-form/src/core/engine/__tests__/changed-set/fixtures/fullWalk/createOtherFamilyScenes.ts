import { sourceEngine } from '../../../scale-table/fixtures/sourceEngine';
import { mountForm } from '../corpus/mountForm';
import type { CorpusRoot, CorpusScene, CorpusStep } from '../corpus/types';
import { requireAt, writeAt } from '../corpus/writeAt';

/**
 * Scenes S1 to S10 of the other family's refutation (review-design-changed-set-slice-6-agy-answer.md
 * section 9), as close to their text as the public API allows; each runs judge W.
 * @param log - Receives each `@.probe(k)` argument in call order; `@.boom()` throws while `boom` is set
 * @returns The scenes in order, named by their label
 */
export function createOtherFamilyScenes(log: unknown[]): CorpusScene[] {
  const probe = (key: unknown) => {
    log.push(key);
    return true;
  };
  const boom = () => {
    throw new Error('boom');
  };
  const quiet = () => true;
  /** A step whose throw is logged instead of ending the scene, since a flag error may reach the caller. */
  const recordThrow = (label: string, run: (root: CorpusRoot) => void): CorpusStep => [
    label,
    (root) => {
      try {
        run(root);
      } catch (error) {
        log.push(`threw ${error instanceof Error ? error.message : String(error)}`);
      }
    },
  ];
  const flagString = (key: string) =>
    ({ type: 'string', controls: { visible: `@.probe("${key}")` } }) as const;
  return [
    {
      name: 'S1 a union host turns string while its child holds a string flag',
      mount: () =>
        mountForm(
          {
            type: 'object',
            properties: {
              box: { type: ['object', 'string'], properties: { f: flagString('f') } },
            },
          },
          { box: { f: 'a' } },
          { probe },
        ),
      steps: [writeAt('/box', 's'), writeAt('/box', { f: 'b' })],
    },
    {
      name: 'S2 an item with a string flag departs',
      mount: () =>
        mountForm(
          { type: 'object', properties: { list: { type: 'array', items: flagString('i') } } },
          { list: ['a', 'b'] },
          { probe },
        ),
      steps: [['/list remove(1)', (root) => requireAt(root, '/list').remove!(1)]],
    },
    {
      name: 'S3 an omitEmpty host, a flagged child reading the context, and a sibling write',
      mount: () =>
        mountForm(
          {
            type: 'object',
            properties: {
              host: {
                type: 'object',
                properties: {
                  f: { type: 'string', controls: { visible: '@.shown' } },
                  other: { type: 'string' },
                },
                options: { omitEmpty: true },
              },
            },
          },
          { host: { f: '', other: '' } },
          { shown: true },
        ),
      steps: [
        writeAt('/host/other', 'x'),
        ['context { shown: false }', (root) => sourceEngine.setContext!(root, { shown: false })],
      ],
    },
    {
      name: 'S4 a derived list grows and shrinks through discovery layouts',
      mount: () =>
        mountForm(
          {
            type: 'object',
            properties: {
              n: { type: 'number' },
              list: {
                type: 'array',
                items: { type: 'number' },
                controls: { derived: '../n > 1 ? [1, 2, 3] : [1]' },
              },
            },
          },
          { n: 0 },
        ),
      steps: [writeAt('/n', 2), writeAt('/n', 0)],
    },
    {
      name: 'S4b one derived list grows through discovery while another shrinks, in one Solve',
      mount: () =>
        mountForm(
          {
            type: 'object',
            properties: {
              n: { type: 'number' },
              grows: {
                type: 'array',
                items: { type: 'number' },
                controls: { derived: '../n > 1 ? [1, 2, 3] : [1]' },
              },
              shrinks: {
                type: 'array',
                items: { type: 'number' },
                controls: { derived: '../n > 1 ? [1] : [1, 2, 3]' },
              },
            },
          },
          { n: 0 },
        ),
      steps: [writeAt('/n', 2), writeAt('/n', 0)],
    },
    {
      name: 'S5 a derived object over a child with an inject, a reset and its own formula',
      mount: () =>
        mountForm(
          {
            type: 'object',
            properties: {
              src: { type: 'number' },
              copy: { type: 'number' },
              d: {
                type: 'object',
                properties: {
                  a: {
                    type: 'number',
                    controls: {
                      derived: '../../src + 10',
                      injectTo: (value: unknown) => ({ '../../copy': value }),
                      resetInteraction: true,
                    },
                  },
                },
                controls: { derived: '({ a: ../src + 0 })' },
              },
            },
          },
          { src: 1 },
        ),
      steps: [writeAt('/src', 5)],
    },
    {
      name: 'S6 two list objects swap places before a trailing sibling',
      mount: () =>
        mountForm(
          {
            type: 'object',
            properties: {
              list: {
                type: 'array',
                items: { type: 'object', properties: { v: { type: 'string' } } },
              },
              tail: { type: 'string' },
            },
          },
          { list: [{ v: 'a' }, { v: 'b' }], tail: 't' },
        ),
      steps: [
        writeAt('/list', [{ v: 'b' }, { v: 'a' }]),
        ['/list remove(0) then push', (root) => {
          const list = requireAt(root, '/list');
          list.remove!(0);
          list.push!({ v: 'b' });
        }],
      ],
    },
    {
      name: 'S7 a field recomputed with equal content: propertyOrder, owner unsetOnInactive, two gates, a flag',
      mount: () =>
        mountForm(
          {
            type: 'object',
            properties: {
              k: { type: 'number' },
              o: {
                type: 'object',
                propertyOrder: ['b', 'a'],
                properties: { a: { type: 'string' }, b: { type: 'string' } },
                controls: {
                  visible: '@.probe("o")',
                  fields: [{ targets: ['a'], controls: { unsetOnInactive: '../k > 5' } }],
                },
                allOf: [
                  { controls: { active: '../k >= 0' }, required: ['a'] },
                  { controls: { active: '../k >= 1' }, required: ['b'] },
                ],
              },
            },
          },
          { k: 1, o: { a: 'a', b: 'b' } },
          { probe },
        ),
      steps: [writeAt('/k', 2), writeAt('/k', 3)],
    },
    {
      name: 'S8 a not live object with a defaulted nested object, then it opens',
      mount: () =>
        mountForm(
          {
            type: 'object',
            properties: {
              on: { type: 'boolean' },
              u: { type: 'string' },
              off: {
                type: 'object',
                controls: { active: '../on' },
                properties: {
                  inner: {
                    type: 'object',
                    default: { z: 1 },
                    properties: { z: { type: 'number' } },
                  },
                  w: { type: 'string' },
                },
              },
            },
          },
          { on: false },
        ),
      steps: [writeAt('/u', '1'), writeAt('/on', true)],
    },
    {
      name: 'S9 a flag throws, recovers, then its host departs while it throws',
      mount: () =>
        mountForm(
          {
            type: 'object',
            properties: {
              on: { type: 'boolean' },
              f: { type: 'string', controls: { visible: '@.boom()', active: '../on' } },
            },
          },
          { on: true, f: 'x' },
          { boom: quiet },
        ),
      steps: [
        recordThrow('context { boom: throws }', (root) => sourceEngine.setContext!(root, { boom })),
        recordThrow('context { boom: quiet }', (root) => sourceEngine.setContext!(root, { boom: quiet })),
        recordThrow('context { boom: throws }, again', (root) => sourceEngine.setContext!(root, { boom })),
        recordThrow('/on <- false', (root) => root.find('/on')?.setValue(false)),
      ],
    },
    {
      name: "S10 a mixed union with property '0' and items switches object, array, object",
      mount: () =>
        mountForm(
          {
            type: 'object',
            properties: {
              x: {
                type: ['object', 'array'],
                properties: { '0': { type: 'string' } },
                items: { type: 'string' },
              },
            },
          },
          { x: { '0': 'a' } },
        ),
      steps: [writeAt('/x', ['b']), writeAt('/x', { '0': 'c' })],
    },
  ];
}
