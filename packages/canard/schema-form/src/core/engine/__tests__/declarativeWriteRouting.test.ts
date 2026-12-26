import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';
import { ValidationMode } from '../foundations/types/state';
import { WriteOption } from '../foundations/types/value';

/*
 * Settle DETAIL WRITE-079: where a declarative value lands is decided by the state of its address
 * when the write is applied. A live node is written, a node leaving in the settlement (or below one)
 * keeps the value, a node whose exit the settlement cancels is written live, and any other inactive
 * address keeps the value in its slot after every caller value and lower winner of the settlement.
 * A batch follows the same calls in sequence.
 */

type Root = ReturnType<typeof nodeFromJSONSchema>;

const create = (jsonSchema: AuthoredSchema, defaultValue: object) =>
  nodeFromJSONSchema({
    jsonSchema,
    defaultValue,
    validationMode: ValidationMode.None,
  });

const observe = (root: Root) => ({
  value: root.value,
  retained: Object.fromEntries(
    root.inactiveValues.map(({ path, value }) => [path, value]),
  ),
});

const inject = (target: string, value: (source: string) => unknown) => ({
  type: 'string' as const,
  controls: {
    inject: (source: unknown) =>
      typeof source === 'string' && source ? { [target]: value(source) } : {},
  },
});

/** Runs the calls in sequence, in one batch, and as one root Merge write when `merge` is given. */
const runModes = (
  schema: AuthoredSchema,
  defaultValue: object,
  calls: readonly ((root: Root) => void)[],
  merge?: Record<string, unknown>,
) => {
  const sequence = create(schema, defaultValue);
  for (const call of calls) call(sequence);
  const batched = create(schema, defaultValue);
  batched.batch(() => {
    for (const call of calls) call(batched);
  });
  const merged = merge && create(schema, defaultValue);
  if (merged) merged.setValue(merge, WriteOption.Merge);
  return {
    sequence: observe(sequence),
    batch: observe(batched),
    merge: merged && observe(merged),
  };
};

const set =
  (path: string, value: unknown) =>
  (root: Root): void =>
    root.find(path)!.setValue(value);

describe('keeps the value of a leaving target written by competing rules (WRITE-079)', () => {
  const layered: AuthoredSchema = {
    type: 'object',
    properties: {
      low: inject('../object', () => ({ on: false, x: 'x1' })),
      object: {
        type: 'object',
        properties: {
          on: { type: 'boolean' },
          x: { type: 'string' },
          p: { type: 'string', controls: { active: '/object/on === true' } },
        },
      },
      high: inject('../object/p', () => 'high'),
    },
  };
  it('a rule omitting the target, then a rule naming it', () => {
    const result = runModes(
      layered,
      { object: { on: true, x: 'x0', p: 'p0' } },
      [set('/low', 'l'), set('/high', 'h')],
      { low: 'l', high: 'h' },
    );
    expect(result.sequence.retained).toEqual({ '/object/p': 'high' });
    expect(result.batch).toEqual(result.sequence);
    expect(result.merge).toEqual({
      value: { low: 'l', object: { on: false, x: 'x1' }, high: 'h' },
      retained: { '/object/p': 'high' },
    });
  });
});

describe('a declarative value for an inactive address follows the caller value of the settlement (WRITE-079)', () => {
  const schema = (target: '../group' | '../b'): AuthoredSchema => ({
    type: 'object',
    properties: {
      bOn: { type: 'boolean' },
      a: { type: 'string' },
      b: { type: 'string', controls: { active: '/bOn === true' } },
      src: inject(target, (source) =>
        target === '../group' ? [`${source}_a`, `${source}_b`] : `${source}_b`,
      ),
    },
    options: { virtual: { group: { fields: ['a', 'b'] } } },
  });
  const DEFAULT = { bOn: false, a: 'a0', b: 'b0' };
  it.each([
    {
      name: 'a group write, then a rule writing the group',
      target: '../group' as const,
      caller: set('/group', ['x', 'b_up']),
    },
    {
      name: 'a group updater, then a rule writing the group',
      target: '../group' as const,
      caller: (root: Root) =>
        root.find('/group')!.setValue(() => ['x', 'b_up']),
    },
    {
      name: 'a root Merge, then a rule writing the constituent',
      target: '../b' as const,
      caller: (root: Root) => root.setValue({ b: 'b_up' }, WriteOption.Merge),
    },
  ])('$name', ({ target, caller }) => {
    const result = runModes(schema(target), DEFAULT, [
      caller,
      set('/src', 's1'),
    ]);
    expect(result.sequence.retained).toEqual({ '/b': 's1_b' });
    expect(result.batch).toEqual(result.sequence);
  });
  it.each([
    { name: 'one Merge naming the group rule', target: '../group' as const },
    { name: 'one Merge naming the direct rule', target: '../b' as const },
  ])('$name', ({ target }) => {
    const root = create(schema(target), DEFAULT);
    root.setValue({ b: 'b_up', src: 's1' }, WriteOption.Merge);
    expect(observe(root).retained).toEqual({ '/b': 's1_b' });
  });
});

describe('a virtual write preserves an omitted child of an inactive object (WRITE-079)', () => {
  it('a group rule naming an inactive object constituent', () => {
    const schema: AuthoredSchema = {
      type: 'object',
      properties: {
        on: { type: 'boolean' },
        a: {
          type: 'object',
          controls: { active: '/on === true' },
          properties: { p: { type: 'string' }, q: { type: 'string' } },
        },
        b: { type: 'string' },
        src: inject('../group', () => [{ p: 'new' }, 'b1']),
      },
      options: { virtual: { group: { fields: ['a', 'b'] } } },
    };
    const DEFAULT = { on: false, a: { p: 'p0', q: 'q0' }, b: 'b0' };
    const rule = create(schema, DEFAULT);
    rule.find('/src')!.setValue('s');
    const caller = create(schema, DEFAULT);
    caller.find('/group')!.setValue([{ p: 'new' }, 'b1']);
    expect(observe(rule).retained).toEqual({ '/a/p': 'new', '/a/q': 'q0' });
    expect(observe(rule).retained).toEqual(observe(caller).retained);
  });
});

describe('a value named for a node whose exit the settlement cancels is written to the live node (WRITE-079)', () => {
  const schema: AuthoredSchema = {
    type: 'object',
    properties: {
      on: { type: 'boolean' },
      object: {
        type: 'object',
        properties: {
          x: { type: 'string' },
          nested: {
            type: 'object',
            controls: { active: '/on === true' },
            properties: { p: { type: 'string' }, q: { type: 'string' } },
          },
        },
      },
      src: inject('../object', (source) => ({
        x: 'x1',
        nested: { p: source },
      })),
      reopen: inject('../on', () => true),
    },
  };
  it('in one batch and in one Merge write', () => {
    const result = runModes(
      schema,
      { on: true, object: { x: 'x0', nested: { p: 'p0', q: 'q0' } } },
      [set('/on', false), set('/src', 'v'), set('/reopen', 'r')],
      { on: false, src: 'v', reopen: 'r' },
    );
    const expected = {
      on: true,
      src: 'v',
      reopen: 'r',
    };
    expect(result.batch).toEqual({
      value: { ...expected, object: { x: 'x1', nested: { p: 'v', q: 'q0' } } },
      retained: {},
    });
    expect(result.merge).toEqual({
      value: { ...expected, object: { x: 'x1', nested: { p: 'v', q: 'q0' } } },
      retained: {},
    });
  });
});
