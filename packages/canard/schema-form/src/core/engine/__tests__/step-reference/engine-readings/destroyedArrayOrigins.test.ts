import { expect, it } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';
import { type FieldNode, isArrayNode } from '@/schema-form/core/surface';
import type { JSONSchema } from '@/schema-form/types';

import { runOnStepReference } from '../../../processes/calculate/__tests__/fixtures/runOnStepReference';
import { expectResetScope } from './fixtures/expectResetScope';

/** List with no defaults, so an absent original stays absent on reset. */
const listSchema = {
  type: 'array',
  items: { type: 'string' },
} satisfies JSONSchema;

/**
 * Find a live field at the time the history needs it.
 * @param root - Mounted form.
 * @param path - Absolute path of the expected node.
 * @returns Live field, or throws if the history did not produce it.
 */
function field(root: FieldNode, path: string): FieldNode {
  const node = root.find(path);
  if (!node) throw Error('Expected a live field at ' + path);
  return node;
}

/**
 * Find a non-union array that supports explicit membership edits.
 * @param root - Mounted form.
 * @param path - Absolute path of the expected array.
 * @returns Live array, or throws if the history did not produce it.
 */
function array(root: FieldNode, path: string) {
  const node = field(root, path);
  if (!isArrayNode(node)) throw Error('Expected an array at ' + path);
  return node;
}

it('resets the same recreated items independently of prior array edits', () => {
  const schema = {
    type: 'object',
    properties: {
      box: { type: ['object', 'null'], properties: { list: listSchema } },
    },
  } satisfies JSONSchema;
  const data = { box: { list: ['a', 'b'] } };
  const freshBox = startSceneRun({ schema }, data).root;
  const freshItems = startSceneRun(
    { schema },
    { box: { list: [undefined, undefined, undefined] } },
  ).root;
  const histories = ['push', 'unchanged', 'clear'] as const;
  const results = histories.map((history) =>
    runOnStepReference(schema, () => {
      const { root } = startSceneRun({ schema }, data);
      if (history === 'push') array(root, '/box/list').push('p');
      if (history === 'clear') array(root, '/box/list').clear();
      field(root, '/box').setValue(null);
      field(root, '/box').setValue({ list: ['x', 'y', 'z'] });
      const itemOutputs = [0, 1, 2].map((index) => {
        const path = '/box/list/' + index;
        field(root, path).resetSubtree();
        expectResetScope(root, freshItems, path);
        expect(field(root, path).value).toBeUndefined();
        return field(root, path).outputValue;
      });
      field(root, '/box/list').resetSubtree();
      expectResetScope(root, freshBox, '/box/list');
      const listOutput = field(root, '/box/list').outputValue;
      field(root, '/box/list/0').setValue('changed');
      field(root, '/box').resetSubtree();
      expectResetScope(root, freshBox, '/box');
      return {
        itemOutputs,
        listOutput,
        boxOutput: field(root, '/box').outputValue,
      };
    }),
  );
  expect(results).toEqual(
    histories.map(() => ({
      itemOutputs: [undefined, undefined, undefined],
      listOutput: ['a', 'b'],
      boxOutput: data.box,
    })),
  );
});

it.each([
  { title: 'null at the array itself', path: '/box/list', replacement: null },
  { title: 'an ancestor omitting the array', path: '/box', replacement: {} },
  {
    title: 'an object replacing the array',
    path: '/box/list',
    replacement: { label: 'object' },
  },
])('starts new item originals after $title', ({ path, replacement }) => {
  const schema = {
    type: 'object',
    properties: {
      box: {
        type: 'object',
        properties: {
          list: {
            ...listSchema,
            type: ['array', 'object', 'null'],
            properties: { label: { type: 'string' } },
          },
        },
      },
    },
  } satisfies JSONSchema;
  const data = { box: { list: ['a', 'b'] } };
  const fresh = startSceneRun(
    { schema },
    { box: { list: [undefined, undefined] } },
  ).root;
  runOnStepReference(schema, () => {
    const { root } = startSceneRun({ schema }, data);
    field(root, path).setValue(replacement);
    field(root, '/box').setValue({ list: ['x', 'y'] });
    for (const itemPath of ['/box/list/0', '/box/list/1']) {
      field(root, itemPath).resetSubtree();
      expectResetScope(root, fresh, itemPath);
    }
  });
});

it('keeps only the inserted originals inside an item replacing a removed item', () => {
  const schema = {
    type: 'object',
    properties: {
      rows: {
        type: 'array',
        items: { type: 'object', properties: { inner: listSchema } },
      },
    },
  } satisfies JSONSchema;
  const inserted = { inner: ['inserted'] };
  const fresh = startSceneRun({ schema }, { rows: [inserted] }).root;
  runOnStepReference(schema, () => {
    const { root } = startSceneRun(
      { schema },
      { rows: [{ inner: ['original', 'old second'] }] },
    );
    array(root, '/rows/0/inner').push('retired third');
    const rows = array(root, '/rows');
    rows.remove(0);
    rows.insert(0, inserted);
    const innerPath = '/rows/0/inner';
    field(root, innerPath).setValue(['changed', 'new second']);
    field(root, innerPath + '/0').resetSubtree();
    expectResetScope(root, fresh, innerPath + '/0');
    field(root, innerPath + '/1').resetSubtree();
    expect(field(root, innerPath + '/1').value).toBeUndefined();
    expect(field(root, innerPath + '/1').outputValue).toBeUndefined();
    field(root, innerPath).resetSubtree();
    expectResetScope(root, fresh, innerPath);
  });
});

it('keeps item originals when a condition hides and readmits the array', () => {
  const schema = {
    type: 'object',
    properties: {
      on: { type: 'boolean' },
      list: { ...listSchema, controls: { active: '../on' } },
    },
  } satisfies JSONSchema;
  const data = { on: true, list: ['a', 'b'] };
  const fresh = startSceneRun(
    { schema },
    { on: true, list: ['b', 'inserted'] },
  ).root;
  runOnStepReference(schema, () => {
    const { root } = startSceneRun({ schema }, data);
    const list = array(root, '/list');
    list.remove(0);
    list.push('inserted');
    list.setValue(['changed', 'changed again']);
    field(root, '/on').setValue(false);
    expect(root.find('/list')).toBeNull();
    field(root, '/on').setValue(true);
    for (const path of ['/list/0', '/list/1']) {
      field(root, path).resetSubtree();
      expectResetScope(root, fresh, path);
    }
  });
});
