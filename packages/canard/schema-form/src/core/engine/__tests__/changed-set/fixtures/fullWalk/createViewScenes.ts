import { WriteOption } from '../../../../types/value';
import { mountForm } from '../corpus/mountForm';
import type { CorpusScene } from '../corpus/types';
import { requireAt, writeAt } from '../corpus/writeAt';

/**
 * Scenes N1 and N3 to N9 of the slice 6 design, section 3 (N2 runs on corpus K). Each is
 * pinned on the present code by its judge, with judge W's comparison running in every Solve.
 * @returns The scenes, named by their design label
 */
export function createViewScenes(): CorpusScene[] {
  const gatedNodeType = {
    type: 'object',
    properties: {
      k: { type: 'number' },
      box: {
        type: ['object', 'string'],
        properties: { a: { type: 'string' }, b: { type: 'string' } },
        allOf: [{ controls: { active: '../k === 1' }, type: 'string' }],
      },
    },
  } as const;
  const derivedOwner = {
    type: 'object',
    properties: {
      src: { type: 'number' },
      d: {
        type: 'object',
        properties: {
          p: { type: 'number' },
          q: { type: 'number' },
          x: { type: 'number', controls: { derived: '(../p ?? 0) + 100' } },
        },
        controls: { derived: '({ p: ../src + 0, q: ../src + 1 })' },
      },
    },
  } as const;
  const gatedKeys = {
    type: 'object',
    properties: {
      on: { type: 'boolean' },
      src: { type: 'number' },
      g1: {
        type: 'number',
        controls: { active: '../on', derived: '../src + 1' },
      },
      g2: {
        type: 'number',
        controls: { active: '../on', derived: '../src + 2' },
      },
    },
  } as const;
  const attachments = {
    type: 'object',
    properties: {
      a: {
        type: 'string',
        controls: { injectTo: (value: unknown) => ({ '../copyA': value }) },
      },
      b: { type: 'string', controls: { resetInteraction: '../u === "reset"' } },
      c: {
        type: 'string',
        controls: { injectTo: (value: unknown) => ({ '../copyC': value }) },
      },
      list: {
        type: 'array',
        items: { type: 'string', controls: { resetInteraction: true } },
      },
      copyA: { type: 'string' },
      copyC: { type: 'string' },
      u: { type: 'string' },
    },
  } as const;
  const terminalHost = {
    type: 'object',
    properties: {
      on: { type: 'boolean' },
      host: {
        type: 'object',
        properties: { k: { type: 'string' } },
        allOf: [{ controls: { active: '../on' }, options: { terminal: true } }],
      },
      u: { type: 'string' },
    },
  } as const;
  const trailingStrings = {
    type: 'object',
    properties: {
      list: {
        type: 'array',
        items: { type: 'string' },
        options: { omitTrailingEmpty: true },
      },
    },
  } as const;
  const emptyHost = {
    type: 'object',
    properties: {
      host: {
        type: 'object',
        properties: { x: { type: 'string' } },
        options: { omitEmpty: true },
      },
    },
  } as const;
  return [
    {
      name: 'N1 a gate changes the node type of box and back',
      mount: () => mountForm(gatedNodeType, { k: 0, box: { a: 'a', b: 'b' } }),
      steps: [writeAt('/k', 1), writeAt('/k', 0)],
    },
    {
      name: 'N3 a derived object over two children with its own formula child',
      mount: () => mountForm(derivedOwner, { src: 1 }),
      steps: [writeAt('/src', 5)],
    },
    {
      name: 'N4 the same formula with automatic writes off, two writes',
      mount: () => mountForm(derivedOwner, { src: 1 }),
      steps: [
        writeAt('/src', 5, WriteOption.DisableAutomaticWrites),
        writeAt('/src', 6, WriteOption.DisableAutomaticWrites),
      ],
    },
    {
      name: 'N5 two gated fields with derived keys leave in one Solve',
      mount: () => mountForm(gatedKeys, { on: true, src: 1 }),
      steps: [writeAt('/on', false)],
    },
    {
      name: 'N6 injects on a and c, resets on b and a list item',
      mount: () =>
        mountForm(attachments, { a: 'a', b: 'b', c: 'c', list: ['x', 'y'], u: '' }),
      steps: [
        writeAt('/u', 'unrelated'),
        ['/list insert(0, "w")', (root) => requireAt(root, '/list').insert!(0, 'w')],
      ],
    },
    {
      name: 'N7 a host closes to terminal and commits, then an unrelated write',
      mount: () => mountForm(terminalHost, { on: false, host: { k: 'a' }, u: '' }),
      steps: [writeAt('/on', true), writeAt('/u', 'unrelated')],
    },
    {
      name: 'N8 six string items with omitTrailingEmpty, index 3 written undefined',
      mount: () => mountForm(trailingStrings, { list: ['a', null, null, 'b', null, null] }),
      steps: [writeAt('/list/3', undefined)],
    },
    {
      name: 'N9 an omitEmpty host whose child is written and back',
      mount: () => mountForm(emptyHost, { host: { x: '' } }),
      steps: [writeAt('/host/x', 'v'), writeAt('/host/x', '')],
    },
  ];
}
