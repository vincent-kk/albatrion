import { expect, it } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';
import {
  type FieldNode,
  isArrayNode,
  reloadFieldNodeForm,
} from '@/schema-form/core/surface';
import type { JSONSchema } from '@/schema-form/types';

import { runOnStepReference } from '../../../processes/calculate/__tests__/fixtures/runOnStepReference';
import { FieldNodeState } from '../../../foundations/types/state';
import { expectResetScope } from './fixtures/expectResetScope';

const rows = {
  type: 'array',
  options: { omitEmpty: false },
  items: { type: 'object', properties: { v: { type: 'string' } } },
} satisfies JSONSchema;

const schema = {
  type: 'object',
  properties: { list: rows, outside: { type: 'string' } },
} satisfies JSONSchema;

const initial = { list: [{ v: 'old' }, { v: 'second' }], outside: 'original' };

/** Look up a live node or fail at the operation that needs it. */
function field(root: FieldNode, path: string): FieldNode {
  const node = root.find(path);
  if (!node) throw Error('Expected a field at ' + path);
  return node;
}

/** Look up a live array that accepts positional edits. */
function array(root: FieldNode, path: string) {
  const node = field(root, path);
  if (!isArrayNode(node)) throw Error('Expected an array at ' + path);
  return node;
}

it('restores the loaded membership after inserting or removing items', () => {
  const fresh = startSceneRun({ schema }, initial).root;
  runOnStepReference(schema, () => {
    const { root } = startSceneRun({ schema }, initial);
    const list = array(root, '/list');
    list.insert(0, { v: 'inserted' });
    field(root, '/list/1/v').setValue('edited');
    const first = field(root, '/list/0');
    list.resetSubtree();
    expectResetScope(root, fresh, '/list');
    expect(field(root, '/list/0')).toBe(first);
    list.remove(0);
    list.resetSubtree();
    expectResetScope(root, fresh, '/list');
    field(root, '/list/0/v').setValue('edited again');
    field(root, '/list/0').resetSubtree();
    expectResetScope(root, fresh, '/list/0');
  });
});

it('resets a moved item and its field at their current index', () => {
  const data = { list: [{ v: 'before' }, ...initial.list] };
  const fresh = startSceneRun({ schema }, data).root;
  runOnStepReference(schema, () => {
    const { root } = startSceneRun({ schema }, initial);
    const list = array(root, '/list');
    const moved = field(root, '/list/0');
    list.insert(0, { v: 'before' });
    list.insert(0, { v: 'temporary' });
    list.remove(0);
    expect(field(root, '/list/1')).toBe(moved);
    field(root, '/list/1/v').setValue('edited');
    moved.resetSubtree();
    expectResetScope(root, fresh, '/list/1');
    field(root, '/list/1/v').setValue('edited again');
    field(root, '/list/1/v').resetSubtree();
    expectResetScope(root, fresh, '/list/1/v');
  });
});

it('resets an inserted item to the value it was inserted with', () => {
  const item = { v: 'inserted' };
  const fresh = startSceneRun(
    { schema },
    { list: [item, ...initial.list] },
  ).root;
  runOnStepReference(schema, () => {
    const { root } = startSceneRun({ schema }, initial);
    array(root, '/list').insert(0, item);
    field(root, '/list/0/v').setValue('edited');
    field(root, '/list/0').resetSubtree();
    expectResetScope(root, fresh, '/list/0');
  });
});

it('resets a position created by a whole write to absence', () => {
  const fresh = startSceneRun(
    { schema },
    { list: [...initial.list, undefined] },
  ).root;
  runOnStepReference(schema, () => {
    const { root } = startSceneRun({ schema }, initial);
    field(root, '/list').setValue([...initial.list, { v: 'growth' }]);
    field(root, '/list/2').resetSubtree();
    expectResetScope(root, fresh, '/list/2');
  });
});

it('leaves the original of a regrown position absent until the list itself resets', () => {
  const freshItem = startSceneRun(
    { schema },
    { list: [initial.list[0], undefined] },
  ).root;
  const freshList = startSceneRun({ schema }, initial).root;
  runOnStepReference(schema, () => {
    const { root } = startSceneRun({ schema }, initial);
    const list = array(root, '/list');
    list.setValue([{ v: 'first' }]);
    list.setValue([{ v: 'first' }, { v: 'new second' }]);
    field(root, '/list/1').resetSubtree();
    expectResetScope(root, freshItem, '/list/1');
    list.resetSubtree();
    expectResetScope(root, freshList, '/list');
  });
});

it('restores a tuple prefix and raw extras to their loaded positions', () => {
  const schema = {
    type: 'array',
    prefixItems: [{ type: 'number' }, { type: 'string' }],
    items: false,
  } satisfies JSONSchema;
  const data = [2, 'old', 'extra'];
  const fresh = startSceneRun({ schema }, data).root;
  runOnStepReference(schema, () => {
    const { root } = startSceneRun({ schema }, data);
    array(root, '').insert(0, 8);
    field(root, '/1').setValue('edited');
    root.resetSubtree();
    expectResetScope(root, fresh, '');
  });
});

it.each(['/list/1', '/list/1/inner'])(
  'restores nested membership under a moved item at %s',
  (scope) => {
    const schema = {
      type: 'object',
      properties: {
        list: {
          type: 'array',
          items: { type: 'object', properties: { inner: rows } },
        },
      },
    } satisfies JSONSchema;
    const item = { inner: [{ v: 'old' }] };
    const inserted = { inner: [{ v: 'other' }] };
    const fresh = startSceneRun({ schema }, { list: [inserted, item] }).root;
    runOnStepReference(schema, () => {
      const { root } = startSceneRun({ schema }, { list: [item] });
      array(root, '/list/0/inner').insert(0, { v: 'temporary' });
      array(root, '/list').insert(0, inserted);
      field(root, '/list/1/inner/1/v').setValue('changed');
      field(root, scope).resetSubtree();
      expectResetScope(root, fresh, scope);
      field(root, '/list/1/inner/0/v').setValue('changed again');
      field(root, '/list/1/inner/0').resetSubtree();
      expectResetScope(root, fresh, '/list/1/inner/0');
    });
  },
);

it.each(['/box', ''])(
  'restores an edited list below reset scope %j',
  (scope) => {
    const schema = {
      type: 'object',
      properties: { box: { type: 'object', properties: { list: rows } } },
    } satisfies JSONSchema;
    const data = { box: { list: initial.list } };
    const fresh = startSceneRun({ schema }, data).root;
    runOnStepReference(schema, () => {
      const { root } = startSceneRun({ schema }, data);
      array(root, '/box/list').remove(1);
      field(root, scope).resetSubtree();
      expectResetScope(root, fresh, scope);
    });
  },
);

it('loads the original containers of a virtual group together', () => {
  const schema = {
    type: 'object',
    properties: { list: rows, title: { type: 'string' } },
    options: { virtual: { group: { fields: ['list', 'title'] } } },
  } satisfies JSONSchema;
  const data = { list: initial.list, title: 'original' };
  const fresh = startSceneRun({ schema }, data).root;
  runOnStepReference(schema, () => {
    const { root } = startSceneRun({ schema }, data);
    array(root, '/list').remove(0);
    field(root, '/title').setValue('changed');
    field(root, '/group').resetSubtree();
    for (const path of ['/group', '/list', '/title'])
      expectResetScope(root, fresh, path);
  });
});

it('initializes an inactive child from the loaded source', () => {
  const schema = {
    type: 'object',
    properties: {
      box: {
        type: 'object',
        properties: {
          on: { type: 'boolean' },
          kept: { type: 'string', controls: { active: '../on' } },
          list: rows,
        },
      },
    },
  } satisfies JSONSchema;
  const data = { box: { on: false, kept: 'original', list: initial.list } };
  const fresh = startSceneRun({ schema }, data).root;
  runOnStepReference(schema, () => {
    const { root } = startSceneRun({ schema }, data);
    field(root, '/box/on').setValue(true);
    field(root, '/box/kept').setValue('edited');
    field(root, '/box/on').setValue(false);
    expect(field(root, '/box').inactiveValues).toContainEqual({
      path: '/box/kept',
      value: 'edited',
    });
    array(root, '/box/list').remove(0);
    field(root, '/box').resetSubtree();
    expectResetScope(root, fresh, '/box');
  });
});

it('uses the data supplied by the latest whole-form reset', () => {
  const data = { list: [{ v: 'replacement' }] };
  const fresh = startSceneRun({ schema }, data).root;
  runOnStepReference(schema, () => {
    const { root } = startSceneRun({ schema }, initial);
    array(root, '/list').remove(0);
    reloadFieldNodeForm(root, data);
    const list = array(root, '/list');
    list.insert(0, { v: 'inserted later' });
    list.resetSubtree();
    expectResetScope(root, fresh, '/list');
  });
});

it('settles a batched reset immediately and clears only its interaction flags', () => {
  const fresh = startSceneRun({ schema }, initial).root;
  runOnStepReference(schema, () => {
    const { root } = startSceneRun({ schema }, initial);
    const list = array(root, '/list');
    list.insert(0, { v: 'temporary' });
    const touched = {
      [FieldNodeState.Edited]: true,
      [FieldNodeState.Touched]: true,
    };
    field(root, '/list/0/v').setState(touched);
    const outside = field(root, '/outside');
    outside.setState(touched);
    root.batch(() => {
      outside.setValue('changed');
      list.resetSubtree();
      expectResetScope(root, fresh, '/list');
    });
    expectResetScope(root, fresh, '/list');
    expect([outside.value, outside.isEdited, outside.isTouched]).toEqual([
      'changed',
      true,
      true,
    ]);
  });
});
