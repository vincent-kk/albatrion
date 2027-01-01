import { expect, it } from 'vitest';

import { buildFieldNodeTree, mountFieldNode } from '@/schema-form/core/surface';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { type Input, applyInput } from './fixtures/replayInputs';

const number = { type: 'number' };
const use = { $ref: '#/$defs/node' };

/** A finite tree declares one more level than the test ever opens. */
function schemaOf(
  shape: string,
  source: string,
  first: boolean,
  recursive: boolean,
) {
  const list = shape === 'list';
  const edge = (node: object) => (list ? { type: 'array', items: node } : node);
  const name = list ? 'next/0' : 'next';
  const start =
    source === 'outside'
      ? (shape === 'property' ? '/branch/' : '/branch/0/') + name
      : source === 'inside'
        ? '..'
        : '../' + name;
  const whole = source === 'inside' ? '../' + name : start;
  const formula = (derived: string) => ({ ...number, controls: { derived } });
  const readers = {
    leaf: formula(start + '/x + 1'),
    shell: formula('((' + whole + ') || {}).x'),
    position: formula(start + '/r/0 + 1'),
    length: formula('((' + start + '/r) || []).length'),
    end: formula(start + '/r/1 + 1'),
  };
  const place = (fields: object) =>
    first ? { ...readers, ...fields } : { ...fields, ...readers };
  const row = (child: object, read: boolean) => {
    const fields = {
      x: number,
      r: {
        type: 'array',
        items: { type: ['number', 'null'] },
        options: { omitTrailingEmpty: true },
      },
      next: edge(child),
    };
    return {
      type: list ? 'object' : ['object', 'null'],
      properties: read && source !== 'outside' ? place(fields) : fields,
    };
  };
  const last = row(number, false);
  const unrolled = row(row(row(last, true), true), true);
  const node = recursive ? use : unrolled;
  const fields = {
    branch: shape === 'property' ? node : { type: 'array', items: node },
  };
  return {
    type: 'object',
    properties: source === 'outside' ? place(fields) : fields,
    ...(recursive && { $defs: { node: row(use, true) } }),
  } as AuthoredSchema;
}

/** The same row moves, loses its last public value, leaves and returns under a new parent. */
function history(shape: string) {
  const list = shape === 'list';
  const row = (x: number) => ({ x, r: [x, null], next: list ? [] : null });
  const wrap = (child: object) => (list ? [child] : child);
  const branch = { ...row(1), next: wrap({ ...row(3), next: wrap(row(4)) }) };
  const initial = { branch: shape === 'property' ? branch : [branch] };
  const path =
    shape === 'property'
      ? '/branch/next'
      : list
        ? '/branch/0/next/0'
        : '/branch/0/next';
  const rows = path + '/r';
  const owner = list ? '/branch/0/next' : path;
  const inputs: Input[] = [
    { set: [path + '/x', 5] },
    { insert: [rows, 0, 6] },
    { remove: [rows, 0] },
    { set: [rows + '/1', 8] },
    { set: [rows + '/1', null] },
    { set: [rows, [9, null, 6]] },
  ];
  if (list) inputs.push({ insert: [owner, 0, row(7)] }, { remove: [owner, 0] });
  inputs.push(
    { set: [owner, wrap(row(8))] },
    { set: [owner, list ? [] : null] },
    { set: [owner, wrap(row(2))] },
    { set: [rows + '/0', 7] },
  );
  return { initial, inputs };
}

it.each([
  ['property', 'outside'],
  ['property', 'inside'],
  ['property', 'deeper'],
  ['list', 'outside'],
  ['list', 'inside'],
  ['list', 'deeper'],
  ['property in a row', 'outside'],
  ['property in a row', 'inside'],
  ['property in a row', 'deeper'],
] as const)(
  'agrees with a finite expansion for a %s and a reader %s',
  (shape, source) => {
    const { initial, inputs } = history(shape);
    for (const first of [true, false])
      for (const write of shape === 'property' ? [false] : [false, true]) {
        const run = (recursive: boolean) => {
          const root = buildFieldNodeTree({
            jsonSchema: schemaOf(shape, source, first, recursive),
            defaultValue: write ? undefined : structuredClone(initial),
          });
          if (write) root.setValue(structuredClone(initial));
          else mountFieldNode(root);
          const outputs = [root.outputValue];
          for (const input of inputs) {
            applyInput(root, structuredClone(input));
            outputs.push(root.outputValue);
          }
          return outputs;
        };
        expect(run(true), JSON.stringify({ first, write })).toEqual(run(false));
      }
  },
);
