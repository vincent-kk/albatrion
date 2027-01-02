import { expect, it } from 'vitest';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import type { BlueprintSchema } from '../../../structures/blueprint';
import {
  dispatchInsert,
  dispatchMount,
  dispatchSetValue,
} from '../../dispatch';
import { readFieldNodeInactiveValues } from '../processes/reflect';
import { getDispatchNode } from './fixtures/getDispatchNode';
import { mountPublicTree } from './fixtures/mountPublicTree';

it.each([[false], [true]] as const)(
  'retains children already inactive before their array exits, candidate=%s',
  (candidate) => {
    const item: BlueprintSchema = {
      type: 'object',
      controls: { active: '../../show' },
      properties: {
        keep: { type: 'string' },
        drop: { type: 'string' },
      },
      ...(candidate
        ? {
            allOf: [
              {
                controls: { active: false },
                properties: { choice: { type: 'number' } },
              },
              {
                controls: { active: false },
                properties: { choice: { type: 'string' } },
              },
            ],
          }
        : {}),
    };
    const { root } = createDispatchTree({
      type: 'object',
      properties: {
        open: { type: 'boolean' },
        show: { type: 'boolean' },
        list: {
          type: 'array',
          controls: { active: '../open' },
          prefixItems: [item, item, item],
        },
      },
    });

    dispatchMount(root, {
      open: true,
      show: true,
      list: [{ keep: 'held', drop: 'gone' }],
    });
    const list = getDispatchNode(root, 'list');
    dispatchSetValue(getDispatchNode(root, 'show'), false);
    dispatchInsert(list, 0, {});
    dispatchSetValue(getDispatchNode(root, 'open'), false);
    expect(readFieldNodeInactiveValues(root)).toEqual([
      { path: '/list', value: [{}, { keep: 'held', drop: 'gone' }] },
    ]);
    dispatchSetValue(getDispatchNode(root, 'open'), true);
    expect(getDispatchNode(root, 'list').__itemCount__).toBe(2);
    expect(readFieldNodeInactiveValues(root)).toEqual([
      { path: '/list/0', value: {} },
      { path: '/list/1', value: { keep: 'held', drop: 'gone' } },
    ]);
    dispatchSetValue(getDispatchNode(root, 'show'), true);
    expect(getDispatchNode(root, 'list').__value__).toEqual([
      {},
      { keep: 'held', drop: 'gone' },
    ]);
  },
);

it.each([{ nested: false }, { nested: true }])(
  'lists the hidden named descendants of a closed array, nested=$nested',
  ({ nested }) => {
    const item = {
      type: 'object',
      properties: {
        a: { type: 'string' },
        b: { type: 'string', controls: { active: '#/showB' } },
      },
    };
    const entries = [
      { a: '1', b: 'x' },
      { a: '2', b: 'y' },
    ];
    const array = { type: 'array', items: item };
    const tree = mountPublicTree(
      {
        type: 'object',
        properties: {
          open: { type: 'boolean' },
          showB: { type: 'boolean' },
          list: {
            type: 'array',
            controls: { active: '../open' },
            items: nested
              ? { type: 'object', properties: { inner: array } }
              : item,
          },
        },
      },
      {
        open: true,
        showB: true,
        list: nested ? [{ inner: entries }] : entries,
      },
    );
    const parent = nested ? '/list/0/inner' : '/list';
    const hidden = entries.map(({ b }, index) => ({
      path: `${parent}/${index}/b`,
      value: b,
    }));
    expect(tree.root.inactiveValues).toEqual([]);
    tree.at('/showB').setValue(false);
    expect(tree.root.inactiveValues).toEqual(hidden);
    tree.at('/open').setValue(false);
    expect
      .soft(tree.root.inactiveValues)
      .toEqual([
        { path: '/list', value: nested ? [{ inner: entries }] : entries },
      ]);
    tree.at('/open').setValue(true);
    expect.soft(tree.root.inactiveValues).toEqual(hidden);
    tree.at('/showB').setValue(true);
    expect(tree.root.inactiveValues).toEqual([]);
    expect(tree.at(parent).value).toEqual(entries);
  },
);

it.each([
  { name: 'the middle item', index: 1, keepSibling: false },
  { name: 'item zero with a retained sibling', index: 0, keepSibling: true },
])(
  'lists the retained named field of $name until it is shown again',
  (scenario) => {
    const { index, keepSibling } = scenario;
    const entries = ['x', 'y', 'z'].map((b, position) => ({
      a: position === index ? 'hide' : 'show',
      b,
      ...(keepSibling && position === index && { keep: 'held' }),
    }));
    const tree = mountPublicTree(
      {
        type: 'object',
        properties: {
          open: { type: 'boolean' },
          list: {
            type: 'array',
            controls: { active: '../open' },
            items: {
              type: 'object',
              properties: {
                a: { type: 'string' },
                b: { type: 'string', controls: { active: '../a !== "hide"' } },
                keep: { type: 'string' },
              },
            },
          },
        },
      },
      { open: true, list: entries },
    );
    const path = `/list/${index}`;
    const hidden = { path: `${path}/b`, value: entries[index].b };
    expect(tree.root.inactiveValues).toEqual([hidden]);
    tree.at('/open').setValue(false);
    expect
      .soft(tree.root.inactiveValues)
      .toEqual([{ path: '/list', value: entries }]);
    tree.at('/open').setValue(true);
    expect(tree.root.inactiveValues).toEqual([hidden]);
    tree.at(`${path}/a`).setValue('show');
    expect(tree.root.inactiveValues).toEqual([]);
    expect(tree.at(path).value).toEqual({
      a: 'show',
      b: hidden.value,
      ...(keepSibling && { keep: 'held' }),
    });
  },
);
