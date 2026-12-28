import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';
import { ValidationMode } from '../foundations/types/state';
import { WriteOption } from '../foundations/types/value';

/*
 * A lower rule names the descendant /o/y and a higher rule the whole /o, in the input that hides /o. Both find a hidden object,
 * so it keeps what it had, also when another rule shows it again. While /o shows, the rules apply from the lowest rank up and
 * the higher one decides the address both name.
 */

type Mode = 'merge' | 'batch' | 'nested';

const inject = (target: string, value: unknown) => ({
  type: 'string' as const,
  controls: {
    inject: (source: unknown) => (source ? { [target]: value } : {}),
  },
});

const createSchema = (isRevived: boolean): AuthoredSchema => ({
  type: 'object',
  properties: {
    on: { type: 'boolean' },
    low: inject('../o/y', 'low'),
    o: {
      type: 'object',
      controls: { active: '/on === true' },
      properties: { x: { type: 'string' }, y: { type: 'string' } },
    },
    high: inject('../o', { x: 'highX', y: 'high' }),
    ...(isRevived ? { reopen: inject('../on', true) } : {}),
  },
});

const run = (isRevived: boolean, mode: Mode, on = false) => {
  const root = nodeFromJSONSchema({
    jsonSchema: createSchema(isRevived),
    defaultValue: { on: true, o: { x: 'x0', y: 'y0' } },
    validationMode: ValidationMode.None,
  });
  const values: Record<string, unknown> = {
    on,
    low: 'l',
    high: 'h',
    ...(isRevived ? { reopen: 'r' } : {}),
  };
  const apply = () => {
    for (const [name, value] of Object.entries(values))
      root.find(`/${name}`)!.setValue(value);
  };
  if (mode === 'merge') root.setValue(values, WriteOption.Merge);
  else if (mode === 'batch') root.batch(apply);
  else root.batch(() => root.batch(apply));
  return root;
};

const MODES = ['merge', 'batch', 'nested'] as const;

it.each(MODES)('an object that leaves keeps what it had (%s)', (mode) => {
  const root = run(false, mode);
  expect(root.find('/o')).toBeNull();
  expect(root.inactiveValues).toEqual([
    { path: '/o', value: { x: 'x0', y: 'y0' } },
  ]);
  root.find('/on')!.setValue(true);
  expect(root.find('/o')!.value).toEqual({ x: 'x0', y: 'y0' });
});

it.each(MODES)(
  'an object that leaves and returns keeps what it had (%s)',
  (mode) => {
    const root = run(true, mode);
    expect(root.find('/o')!.value).toEqual({ x: 'x0', y: 'y0' });
    expect(root.inactiveValues).toEqual([]);
  },
);

it.each(MODES)(
  'the higher whole write decides an object that stays (%s)',
  (mode) => {
    const root = run(false, mode, true);
    expect(root.find('/o')!.value).toEqual({ x: 'highX', y: 'high' });
  },
);

it.each([
  ['descendant first', false, 'wholeY'],
  ['descendant first', true, 'wholeY'],
  ['parent first', false, 'low'],
  ['parent first', true, 'low'],
] as const)(
  'one rule writes overlapping addresses in the order it returns them, to a live object only (%s, revived=%s)',
  (order, revived, live) => {
    const descendant = ['../o/n/y', 'low'] as const;
    const parent = ['../o', { n: { x: 'wholeX', y: 'wholeY' } }] as const;
    const entries =
      order === 'parent first' ? [parent, descendant] : [descendant, parent];
    const write = (on: boolean) => {
      const root = nodeFromJSONSchema({
        jsonSchema: {
          type: 'object',
          properties: {
            on: { type: 'boolean' },
            src: {
              type: 'string',
              controls: {
                inject: (value) => (value ? Object.fromEntries(entries) : {}),
              },
            },
            o: {
              type: 'object',
              controls: { active: '/on === true' },
              properties: {
                n: {
                  type: 'object',
                  properties: { x: { type: 'string' }, y: { type: 'string' } },
                },
              },
            },
            ...(revived ? { reopen: inject('../on', true) } : {}),
          },
        },
        defaultValue: { on: true, o: { n: { x: 'x0', y: 'y0' } } },
        validationMode: ValidationMode.None,
      });
      root.setValue(
        { on, src: 's', ...(revived ? { reopen: 'r' } : {}) },
        WriteOption.Merge,
      );
      return root;
    };
    const kept = { n: { x: 'x0', y: 'y0' } };
    const root = write(false);
    expect(root.find('/o')?.value).toEqual(revived ? kept : undefined);
    expect(root.inactiveValues).toEqual(
      revived ? [] : [{ path: '/o', value: kept }],
    );
    expect(write(true).find('/o')!.value).toEqual({
      n: { x: 'wholeX', y: live },
    });
  },
);

it.each([false, true] as const)(
  'settles overlapping aliases in caller order (reverse=%s)',
  (reverse) => {
    const root = nodeFromJSONSchema({
      jsonSchema: {
        type: 'object',
        options: {
          virtual: {
            g1: { fields: ['box', 'b'] },
            g2: { fields: ['box', 'c'] },
          },
        },
        properties: {
          on: { type: 'boolean' },
          box: {
            type: 'object',
            properties: {
              nested: {
                type: 'object',
                properties: {
                  p: { type: 'string' },
                  q: { type: 'string', controls: { active: '/on === true' } },
                },
              },
            },
          },
          b: { type: 'string' },
          c: { type: 'string' },
          s1: inject('../g1', [{ nested: { q: 'retq' } }, 'b1']),
          s2: inject('../g2', [{ nested: { p: 'newp' } }, 'c1']),
        },
      },
      defaultValue: { on: false, box: { nested: { p: 'p0', q: 'q0' } } },
      validationMode: ValidationMode.None,
    });
    const callers = [
      ['/s1', 'retq'],
      ['/s2', 'newp'],
    ] as const;
    root.batch(() => {
      for (const [path, value] of reverse ? [...callers].reverse() : callers)
        root.find(path)!.setValue(value);
    });
    expect(root.find('/box')!.value).toEqual(
      reverse ? {} : { nested: { p: 'newp' } },
    );
    expect(root.inactiveValues).toEqual([
      { path: '/box/nested/q', value: 'retq' },
    ]);
  },
);

it.each([
  ['whole last', false],
  ['whole last', true],
  ['whole first', false],
  ['whole first', true],
] as const)(
  'three overlapping targets agree with sequential writes (WRITE-079, %s, revived=%s)',
  (order, revived) => {
    const low =
      order === 'whole last'
        ? inject('../o/n/y', 'low')
        : inject('../o', { x: 'lowX', n: { x: 'lowNX', y: 'lowNY' } });
    const high =
      order === 'whole last'
        ? inject('../o', { x: 'highX', n: { x: 'highNX', y: 'highNY' } })
        : inject('../o/n/y', 'high');
    const jsonSchema: AuthoredSchema = {
      type: 'object',
      properties: {
        on: { type: 'boolean' },
        low,
        mid: inject('../o/g', ['middleX', { x: 'middleNX', y: 'middleNY' }]),
        high,
        o: {
          type: 'object',
          controls: { active: '/on === true' },
          options: { virtual: { g: { fields: ['x', 'n'] } } },
          properties: {
            x: { type: 'string' },
            n: {
              type: 'object',
              properties: { x: { type: 'string' }, y: { type: 'string' } },
            },
          },
        },
        ...(revived ? { reopen: inject('../on', true) } : {}),
      },
    };
    const values = {
      on: false,
      low: 'l',
      mid: 'm',
      high: 'h',
      ...(revived ? { reopen: 'r' } : {}),
    };
    const observe = (mode: Mode | 'sequence') => {
      const root = nodeFromJSONSchema({
        jsonSchema,
        defaultValue: { on: true, o: { x: 'x0', n: { x: 'nx0', y: 'ny0' } } },
        validationMode: ValidationMode.None,
      });
      const write = () => {
        for (const [key, value] of Object.entries(values))
          root.find('/' + key)!.setValue(value);
      };
      if (mode === 'merge') root.setValue(values, WriteOption.Merge);
      else if (mode === 'batch') root.batch(write);
      else if (mode === 'nested') root.batch(() => root.batch(write));
      else write();
      return {
        value: root.value,
        retained: Object.fromEntries(
          root.inactiveValues.map(({ path, value }) => [path, value]),
        ),
      };
    };
    const expected = observe('sequence');
    for (const mode of ['merge', 'batch', 'nested'] as const)
      expect(observe(mode), mode).toEqual(expected);
  },
);
