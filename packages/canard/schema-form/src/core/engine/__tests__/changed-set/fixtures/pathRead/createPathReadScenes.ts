import { SchemaFormError } from '@/schema-form/errors';

import { sourceEngine } from '../../../scale-table/fixtures/sourceEngine';
import { mountForm } from '../corpus/mountForm';
import type { CorpusRoot, CorpusScene, CorpusStep } from '../corpus/types';
import { requireAt, writeAt } from '../corpus/writeAt';

/**
 * Forms aimed at the review claims on the path read: M1 (pointers the frozen walk never indexed,
 * departed lifetimes), M2 (two occurrences at one pointer) and M3 (a flag's host lifetime at
 * evaluation against after the walk).
 * @returns The scenes, each named by its claim
 */
export function createPathReadScenes(): CorpusScene[] {
  // `@.boom()` throws once armed; a step whose operation reports the thrown flag is caught, so
  // the scene goes on and the Solve that produced the report is still compared.
  const armed = { isArmed: false };
  const boom = () => {
    if (armed.isArmed) throw new Error('boom');
    return true;
  };
  const armedStep = (
    label: string,
    run: (root: CorpusRoot) => void,
  ): CorpusStep => [
    `armed ${label}`,
    (root) => {
      armed.isArmed = true;
      try {
        run(root);
      } catch (error) {
        if (!(error instanceof SchemaFormError)) throw error;
      }
    },
  ];
  // The list items' flag reads what arms it (`@.armed`), so it stays pure: arming is a context
  // change the flag reads, and a later push creates items whose flag throws in that Solve.
  const throwIf = (isArmed: unknown) => {
    if (isArmed) throw new Error('boom');
    return true;
  };
  const caughtStep = (label: string, run: (root: CorpusRoot) => void): CorpusStep => [
    label,
    (root) => {
      try {
        run(root);
      } catch (error) {
        if (!(error instanceof SchemaFormError)) throw error;
      }
    },
  ];
  const gatedObject = {
    type: 'object',
    properties: {
      on: { type: 'boolean' },
      x: {
        type: 'object',
        properties: {
          y: { type: 'string' },
          z: { type: 'object', properties: { w: { type: 'string' } } },
        },
        controls: { active: '../on' },
      },
      u: { type: 'string' },
    },
  } as const;
  const replacedType = {
    type: 'object',
    properties: {
      k: { type: 'number' },
      box: {
        type: ['object', 'string'],
        properties: { a: { type: 'string' }, b: { type: 'string' } },
        controls: { visible: '../k === 1' },
        allOf: [{ controls: { active: '../k === 1' }, type: 'string' }],
      },
    },
  } as const;
  const objectList = {
    type: 'object',
    properties: {
      list: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            a: { type: 'string' },
            b: { type: 'object', properties: { c: { type: 'string' } } },
          },
        },
      },
    },
  } as const;
  const splitLayout = {
    type: 'object',
    properties: { flag: { type: 'boolean' } },
    allOf: [
      {
        controls: { active: './flag' },
        properties: {
          v: {
            type: 'object',
            properties: { '0': { type: 'string' }, x: { type: 'string' } },
          },
        },
      },
      {
        controls: { active: '!./flag' },
        properties: { v: { type: 'array', items: { type: 'string' } } },
      },
    ],
  } as const;
  const inactiveSplitLayout = {
    type: 'object',
    properties: {
      on: { type: 'boolean' },
      holder: { ...splitLayout, controls: { active: '../on' } },
    },
  } as const;
  const overlay = {
    type: 'object',
    $defs: {
      node: {
        type: 'object',
        properties: { v: { type: 'string' }, next: { $ref: '#/$defs/node' } },
      },
    },
    properties: { head: { $ref: '#/$defs/node' } },
  } as const;
  const throwingItems = {
    type: 'object',
    properties: {
      list: {
        type: 'array',
        items: { type: 'string', controls: { visible: '@.throwIf(@.armed)' } },
      },
    },
  } as const;
  const rootFieldsFlag = (expression: string) =>
    ({
      type: 'object',
      properties: {
        on: { type: 'boolean' },
        x: { type: 'string', controls: { active: '../on' } },
      },
      controls: {
        fields: [{ targets: ['x'], controls: { visible: expression } }],
      },
    }) as const;
  return [
    {
      name: 'M1 a gated object departs, then an unrelated write, then it returns',
      mount: () =>
        mountForm(gatedObject, {
          on: true,
          x: { y: 'y', z: { w: 'w' } },
          u: '',
        }),
      steps: [
        writeAt('/on', false),
        writeAt('/u', 'unrelated'),
        writeAt('/on', true),
      ],
    },
    {
      name: 'M1 a gated object loaded inactive with values below it',
      mount: () =>
        mountForm(gatedObject, {
          on: false,
          x: { y: 'y', z: { w: 'w' } },
          u: '',
        }),
      steps: [writeAt('/u', 'unrelated'), writeAt('/on', true)],
    },
    {
      name: 'M1 M3 a field replaced by another type, with a visible flag on it',
      mount: () => mountForm(replacedType, { k: 0, box: { a: 'a', b: 'b' } }),
      steps: [writeAt('/k', 1), writeAt('/k', 0)],
    },
    {
      name: 'M1 an item removed from a list of objects with items below it',
      mount: () =>
        mountForm(objectList, {
          list: [
            { a: '0', b: { c: '0' } },
            { a: '1', b: { c: '1' } },
            { a: '2', b: { c: '2' } },
          ],
        }),
      steps: [
        ['/list remove(0)', (root) => requireAt(root, '/list').remove!(0)],
        ['/list remove(1)', (root) => requireAt(root, '/list').remove!(1)],
      ],
    },
    {
      name: 'M2 object and array layouts that both have a child at /v/0',
      mount: () => mountForm(splitLayout, { flag: false, v: ['a', 'b'] }),
      steps: [writeAt('/flag', true), writeAt('/flag', false)],
    },
    {
      name: 'M2 the same layouts under an inactive holder, then the holder turns active',
      mount: () =>
        mountForm(inactiveSplitLayout, {
          on: false,
          holder: { flag: false, v: ['a'] },
        }),
      steps: [
        writeAt('', { on: false, holder: { flag: true, v: { '0': 'x' } } }),
        writeAt('/on', true),
      ],
    },
    {
      name: 'M2 a recursive reference overlay three levels deep',
      mount: () =>
        mountForm(overlay, {
          head: { v: '1', next: { v: '2', next: { v: '3' } } },
        }),
      steps: [writeAt('/head/next/v', 'two')],
    },
    {
      name: 'M3 a throwing flag on list items the same Solve creates',
      mount: () => mountForm(throwingItems, { list: ['a'] }, { throwIf, armed: false }),
      steps: [
        caughtStep('arm through the context', (root) =>
          sourceEngine.setContext!(root, { throwIf, armed: true }),
        ),
        caughtStep('/list push("b")', (root) =>
          requireAt(root, '/list').push!('b'),
        ),
        caughtStep('/list push("c")', (root) =>
          requireAt(root, '/list').push!('c'),
        ),
      ],
    },
    {
      name: 'M3 a root fields flag for a child the same Solve creates',
      mount: () => mountForm(rootFieldsFlag('../on'), { on: false }),
      steps: [writeAt('/on', true)],
    },
    {
      name: 'M3 a throwing root fields flag for a child the same Solve creates',
      mount: () => {
        armed.isArmed = false;
        return mountForm(rootFieldsFlag('@.boom()'), { on: false }, { boom });
      },
      steps: [
        armedStep('/on <- true', (root) =>
          requireAt(root, '/on').setValue(true),
        ),
        armedStep('/on <- false', (root) =>
          requireAt(root, '/on').setValue(false),
        ),
      ],
    },
  ];
}
