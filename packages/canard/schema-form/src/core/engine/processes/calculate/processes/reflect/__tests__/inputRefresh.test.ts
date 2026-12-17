import { isArray } from '@winglet/common-utils/filter';
import { describe, expect, it } from 'vitest';

import type { BlueprintSchema } from '../../../../../structures/blueprint';
import { createDispatchTree } from '../../../../../__tests__/fixtures/createDispatchTree';
import type { DispatchTestNode } from '../../../../../__tests__/fixtures/createDispatchTree';
import { FieldNodeEventType } from '../../../../../structures/record';
import { WriteOption } from '../../../../../foundations/types/value';
import {
  dispatchMount,
  dispatchRelayInput,
  dispatchSetValue,
  dispatchWriteInput,
  subscribeFieldNode,
} from '../../../../dispatch';

/**
 * Mount a form and collect the paths whose input is asked to refresh by the next delivery.
 * @param schema - Authored form schema
 * @param load - Value installed at mount
 * @returns The root, a lookup of live records by path and the refreshed paths since the last `clear`
 */
const mountForm = (schema: BlueprintSchema, load: unknown) => {
  const { root } = createDispatchTree(schema);
  dispatchMount(root, load);
  const refreshed = new Set<string>();
  const find = (path: string): DispatchTestNode => {
    let node: DispatchTestNode | undefined = root;
    for (const name of path.split('/').slice(1))
      node = node?.__childrenByName__?.[name];
    if (!node) throw Error(`Expected a live field at ${path}`);
    return node;
  };
  const watch = (...paths: string[]) => {
    for (const path of paths) {
      const node = find(path);
      subscribeFieldNode(node, ({ type }) => {
        if (type & FieldNodeEventType.RequestRefresh) refreshed.add(node.path);
      });
    }
  };
  return { root, find, watch, refreshed };
};

/** A field typed as a string or a number that a gate narrows to a number while `enabled` is true. */
const narrowedValueSchema: BlueprintSchema = {
  type: 'object',
  properties: {
    enabled: { type: 'boolean' },
    value: { type: ['string', 'number'] },
  },
  allOf: [
    {
      controls: { active: './enabled === true' },
      properties: { value: { type: 'number' } },
    },
  ],
};

describe('a value that another writer changes in the same operation', () => {
  it('asks the input to refresh when a formula overwrites its own write', () => {
    const form = mountForm(
      {
        type: 'object',
        properties: {
          m: { type: 'string' },
          t: {
            type: 'string',
            controls: {
              derived: '../m',
              injectTo: (value: unknown) => ({
                '../m': String(value).toUpperCase(),
              }),
            },
          },
        },
      },
      { m: 'a', t: 'a' },
    );
    form.watch('/t');
    dispatchWriteInput(form.find('/t'), 'bc');
    expect(form.find('/t').__value__).toBe('BC');
    expect(form.refreshed.has('/t')).toBe(true);
  });

  it('asks the input to refresh when a handler chain rewrites the typed field', () => {
    const form = mountForm(
      {
        type: 'object',
        properties: {
          t: {
            type: 'string',
            controls: { injectTo: (value: unknown) => ({ '../m': value }) },
          },
          m: {
            type: 'string',
            controls: {
              injectTo: (value: unknown) => ({
                '../t': String(value).toUpperCase(),
              }),
            },
          },
        },
      },
      { t: 'a', m: 'a' },
    );
    form.watch('/t');
    dispatchWriteInput(form.find('/t'), 'bc');
    expect(form.find('/t').__value__).toBe('BC');
    expect(form.refreshed.has('/t')).toBe(true);
  });
});

describe('a published value that changes while its source stays', () => {
  it('asks the input to refresh when a gate narrows the held text to a number', () => {
    const form = mountForm(narrowedValueSchema, { enabled: false, value: '7' });
    form.watch('/value');
    expect(form.find('/value').__value__).toBe('7');
    dispatchSetValue(form.find('/enabled'), true);
    expect(form.find('/value').source).toBe('7');
    expect(form.find('/value').__value__).toBe(7);
    expect(form.refreshed.has('/value')).toBe(true);
  });

  it('asks the input to refresh when a gate makes its stored text unread', () => {
    const form = mountForm(narrowedValueSchema, {
      enabled: false,
      value: 'abc',
    });
    form.watch('/value');
    dispatchSetValue(form.find('/enabled'), true);
    expect(form.find('/value').source).toBe('abc');
    expect(form.find('/value').__value__).toBe(undefined);
    expect(form.refreshed.has('/value')).toBe(true);
  });
});

describe('the input own emission', () => {
  it('asks no refresh when text typed into a number field is read as a number', () => {
    const form = mountForm(
      { type: 'object', properties: { n: { type: 'number' } } },
      { n: 1 },
    );
    form.watch('/n');
    dispatchWriteInput(form.find('/n'), '7');
    expect(form.find('/n').source).toBe('7');
    expect(form.find('/n').__value__).toBe(7);
    expect(form.refreshed.size).toBe(0);
  });

  it('asks no refresh when text is typed into a string field', () => {
    const form = mountForm(
      { type: 'object', properties: { s: { type: 'string' } } },
      { s: 'a' },
    );
    form.watch('/s');
    dispatchWriteInput(form.find('/s'), 'ab');
    expect(form.refreshed.size).toBe(0);
  });

  it('asks no refresh when the parent writes a copy of what the input relayed', () => {
    const form = mountForm(
      {
        type: 'object',
        properties: { list: { type: 'array', items: { type: 'string' } } },
      },
      { list: ['a'] },
    );
    form.watch('/list');
    const list = form.find('/list');
    dispatchRelayInput(list, ['a', 'b'], WriteOption.Overwrite, (value) =>
      dispatchSetValue(form.root, { list: isArray(value) ? [...value] : value }),
    );
    expect(list.__value__).toEqual(['a', 'b']);
    expect(form.refreshed.has('/list')).toBe(false);
  });

  it('asks the input to refresh when the parent writes something other than what it relayed', () => {
    const form = mountForm(
      {
        type: 'object',
        properties: { list: { type: 'array', items: { type: 'string' } } },
      },
      { list: ['red'] },
    );
    form.watch('/list');
    const list = form.find('/list');
    dispatchRelayInput(list, ['red'], WriteOption.Overwrite, (value) => {
      if (isArray(value)) value[0] = 'blue';
      dispatchSetValue(form.root, { list: value });
    });
    expect(list.__value__).toEqual(['blue']);
    expect(form.refreshed.has('/list')).toBe(true);
  });
});

describe('a value that did not change', () => {
  it('asks no refresh when a caller writes the value the field already has', () => {
    const form = mountForm(
      { type: 'object', properties: { s: { type: 'string' } } },
      { s: 'a' },
    );
    form.watch('/s');
    dispatchSetValue(form.find('/s'), 'a');
    expect(form.refreshed.size).toBe(0);
  });

  it('asks no refresh when a handler writes the value the field already had', () => {
    const form = mountForm(
      {
        type: 'object',
        properties: {
          t: {
            type: 'string',
            controls: { injectTo: () => ({ '../m': 'k' }) },
          },
          m: { type: 'string' },
        },
      },
      { t: 'a', m: 'k' },
    );
    form.watch('/t', '/m');
    dispatchWriteInput(form.find('/t'), 'b');
    expect(form.find('/m').__value__).toBe('k');
    expect(form.refreshed.size).toBe(0);
  });
});

describe('a branch whose child changed', () => {
  it('asks the object and array holding a typed field to refresh, and not the typed field', () => {
    const form = mountForm(
      {
        type: 'object',
        properties: {
          o: { type: 'object', properties: { s: { type: 'string' } } },
          list: { type: 'array', items: { type: 'string' } },
        },
      },
      { o: { s: 'a' }, list: ['a'] },
    );
    form.watch('/o', '/list', '/o/s', '/list/0');
    dispatchWriteInput(form.find('/o/s'), 'ab');
    dispatchWriteInput(form.find('/list/0'), 'ab');
    expect([...form.refreshed].sort()).toEqual(['/list', '/o']);
  });
});
