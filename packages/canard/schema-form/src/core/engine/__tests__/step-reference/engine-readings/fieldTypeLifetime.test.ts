import { expect, it } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';
import { FormWarningCode } from '@/schema-form/errors';

import { SetValueOption, reloadFieldNodeForm } from '../../../../surface';
import type { FieldNode } from '../../../../surface';
import type { AuthoredSchema } from '../../../foundations/types/jsonSchema';
import { step } from '../step';
import type { Result, Settlement } from '../types';

/** Two independently selected declarations at the same named field. */
const alternatives = (first: AuthoredSchema, second: AuthoredSchema) =>
  ({
    type: 'object',
    controls: { discriminator: 'kind' },
    properties: { kind: { type: 'string' } },
    oneOf: [
      { properties: { kind: { const: 'a' }, v: first } },
      { properties: { kind: { const: 'b' }, v: second } },
    ],
  }) satisfies AuthoredSchema;

/** Compare every completed operation and compare continuation by paired identities. */
function compareHistory(
  schema: AuthoredSchema & Record<string, unknown>,
  value: unknown,
) {
  const { root, reports } = startSceneRun({ schema }, value);
  let reference = step(schema, undefined, { kind: 'load', value });
  let nodes = new Map<string, { node: FieldNode; instance: number }>();
  const compare = (result: Result) => {
    expect(root.outputValue).toEqual(result.readings.get('')?.output);
    const next = new Map<string, { node: FieldNode; instance: number }>();
    for (const [path, reading] of result.readings) {
      if (path === '') continue;
      const node = root.find(path);
      if (!reading.isLive) {
        expect(node, path).toBeNull();
        continue;
      }
      if (!node) throw new Error('Missing live node at ' + path);
      expect(node.type, path).toBe(reading.nodeType);
      expect(node.value, path).toEqual(reading.value);
      const previous = nodes.get(path);
      if (previous)
        expect(node === previous.node, path).toBe(
          reading.instance === previous.instance,
        );
      next.set(path, { node, instance: reading.instance });
    }
    nodes = next;
  };
  compare(reference);

  const advance = (operation: Settlement, apply?: () => void) => {
    if (apply) apply();
    else if (!('kind' in operation)) {
      const node = operation.path === '' ? root : root.find(operation.path);
      if (!node) throw new Error('Missing write target ' + operation.path);
      node.setValue(operation.value);
    } else throw new Error('Expected an engine driver for ' + operation.kind);
    reference = step(schema, reference.state, operation);
    if ('kind' in operation && operation.kind === 'load') nodes.clear();
    compare(reference);
    return reference;
  };
  return { root, reports, advance, reference: () => reference };
}

/** String alternative used to establish a prior lifetime. */
const stringField = { type: 'string' } as const;
/** Number alternative without a birth fill. */
const numberField = { type: 'number' } as const;

it.each([undefined, 7])(
  'replaces a discriminator field on both switches (number default %s)',
  (fill) => {
    const schema = alternatives(stringField, { ...numberField, default: fill });
    const run = compareHistory(schema, { kind: 'a', v: 'abc' });
    const old = run.root.find('/v')!;
    const instance = run.reference().readings.get('/v')!.instance;
    run.advance({ path: '/kind', value: 'b' });
    expect(run.root.find('/v')?.value).toBe(fill);
    expect(run.root.outputValue).toEqual(
      compareHistory(schema, fill ? { kind: 'b', v: fill } : { kind: 'b' }).root
        .outputValue,
    );
    expect(old.value).toBe('abc');
    expect(old.isActive).toBe(false);
    expect(run.root.inactiveValues).toEqual([]);
    run.advance({ kind: 'setHeld', instance, value: 'refused' }, () =>
      old.setValue('refused'),
    );
    expect(run.reference().warnings).toEqual(['detached-write']);
    expect(
      run.reports.filter(
        ({ code }) => code === FormWarningCode.DetachedNodeWrite,
      ),
    ).toHaveLength(1);
    run.advance({ path: '/v', value: 5 });
    run.advance({ path: '/kind', value: 'a' });
    expect(run.root.outputValue).toEqual(
      compareHistory(schema, { kind: 'a' }).root.outputValue,
    );
  },
);

it.each([
  {
    from: { type: 'object', properties: { x: stringField } },
    input: { x: 'old' },
    to: { type: 'array', items: numberField },
    entered: [],
  },
  {
    from: stringField,
    input: 'old',
    to: { type: 'object', properties: { x: { ...numberField, default: 4 } } },
    entered: { x: 4 },
  },
  {
    from: stringField,
    input: '2',
    to: { type: ['string', 'number'] },
    entered: undefined,
  },
] as const)(
  'starts a fresh $to.type field in place of $from.type',
  ({ from, input, to, entered }) => {
    const schema = alternatives(from, to);
    const run = compareHistory(schema, { kind: 'a', v: input });
    run.advance({ path: '/kind', value: 'b' });
    expect(run.root.find('/v')?.value).toEqual(entered);
    expect(run.root.outputValue).toEqual(
      compareHistory(schema, { kind: 'b' }).root.outputValue,
    );
    run.advance({ path: '/kind', value: 'a' });
    expect(run.root.outputValue).toEqual(
      compareHistory(schema, { kind: 'a' }).root.outputValue,
    );
  },
);

it('installs supplied input ahead of an entering default and reloads the original on subtree reset', () => {
  const schema = alternatives(stringField, { ...numberField, default: 7 });
  const initial = { kind: 'a', v: '3' };
  const run = compareHistory(schema, initial);
  run.advance({ path: '', value: { kind: 'b', v: 5 } });
  expect(run.root.find('/v')?.value).toBe(5);
  run.advance({ kind: 'reset', path: '/v' }, () =>
    run.root.find('/v')!.resetSubtree(),
  );
  expect(run.root.outputValue).toEqual(
    compareHistory(schema, { kind: 'b', v: '3' }).root.outputValue,
  );
  run.advance({ kind: 'load', value: initial }, () =>
    reloadFieldNodeForm(run.root, initial),
  );
  expect(run.root.outputValue).toEqual(initial);
  const loaded = { kind: 'b', v: 0 };
  run.advance({ kind: 'load', value: loaded }, () =>
    reloadFieldNodeForm(run.root, loaded),
  );
  expect(run.root.outputValue).toEqual(loaded);
});

it('derives and attaches the entering declaration before its handler reads', () => {
  const schema = {
    ...alternatives(stringField, {
      ...numberField,
      controls: {
        derived: '21 * 2',
        injectTo: (value) => ({ '/receipt': value }),
      },
    }),
  };
  const form = {
    ...schema,
    properties: { ...schema.properties, receipt: numberField },
  };
  const run = compareHistory(form, { kind: 'a', v: 'old' });
  const result = run.advance({ path: '/kind', value: 'b' });
  expect(run.root.outputValue).toEqual({ kind: 'b', v: 42, receipt: 42 });
  expect(result.calls.map(({ value }) => value)).toEqual([42]);
});

it('discards a different-type kept source on admission with or without an inactive interval', () => {
  const schema = {
    type: 'object',
    properties: { a: { type: 'boolean' }, b: { type: 'boolean' } },
    allOf: [
      {
        controls: { active: './a' },
        properties: {
          v: { ...stringField, controls: { unsetOnInactive: false } },
        },
      },
      {
        controls: { active: './b' },
        properties: { v: { ...numberField, default: 7 } },
      },
    ],
  } as const;
  const initial = { a: true, b: false, v: 'abc' };
  const direct = compareHistory(schema, initial);
  const staged = compareHistory(schema, initial);
  staged.advance({ path: '/a', value: false });
  staged.advance({ path: '/v', value: 'kept-write' }, () =>
    staged.root.setValue({ v: 'kept-write' }, SetValueOption.Merge),
  );
  expect(staged.reference().readings.get('/v')?.keptSource).toBe('kept-write');
  direct.advance({ path: '', value: { a: false, b: true } });
  staged.advance({ path: '/b', value: true });
  expect(staged.root.outputValue).toEqual(direct.root.outputValue);
  expect(staged.root.inactiveValues).toEqual([]);
  for (const run of [direct, staged]) {
    run.advance({ path: '', value: { a: true, b: false } });
    expect(run.root.outputValue).toEqual(
      compareHistory(schema, { a: true, b: false }).root.outputValue,
    );
  }
});

it.each(['items', 'prefixItems'] as const)(
  'replaces the field at a selected %s position',
  (keyword) => {
    const schema = {
      type: 'object',
      properties: {
        numeric: { type: 'boolean' },
        list: {
          type: 'array',
          allOf: [
            {
              controls: { active: '../numeric' },
              ...(keyword === 'items'
                ? { items: { ...numberField, default: 7 } }
                : { prefixItems: [{ ...numberField, default: 7 }] }),
            },
            {
              controls: { active: '!../numeric' },
              ...(keyword === 'items'
                ? { items: stringField }
                : { prefixItems: [stringField] }),
            },
          ],
        },
      },
    } as const;
    const run = compareHistory(schema, { numeric: false, list: ['old'] });
    run.advance({ path: '/numeric', value: true });
    expect(run.root.outputValue).toEqual({ numeric: true, list: [7] });
    run.advance({ path: '/numeric', value: false });
    expect(run.root.outputValue).toEqual({ numeric: false, list: [null] });
  },
);

it('retains the committed field when a reaction reverses the selection inside one operation', () => {
  const schema = alternatives(stringField, numberField);
  const form = {
    ...schema,
    properties: {
      kind: {
        type: 'string',
        controls: {
          injectTo: (kind) => (kind === 'b' ? { '/kind': 'a' } : {}),
        },
      },
    },
  } satisfies AuthoredSchema;
  const run = compareHistory(form, { kind: 'a', v: 'abc' });
  run.advance({ path: '/kind', value: 'b' });
  expect(run.root.outputValue).toEqual({ kind: 'a', v: 'abc' });
});

it('commits a different lifetime at each member of a batch', () => {
  const schema = alternatives(
    { ...stringField, default: 'A' },
    { ...numberField, default: 7 },
  );
  const run = compareHistory(schema, { kind: 'a', v: 'abc' });
  run.root.batch(() => {
    run.advance({ path: '/kind', value: 'b' });
    expect(run.root.find('/v')?.value).toBe(7);
    run.advance({ path: '/kind', value: 'a' });
    expect(run.root.find('/v')?.value).toBe('A');
  });
});

it('uses the declared node type for a direct wrong-kind write', () => {
  const schema = alternatives(stringField, numberField);
  const run = compareHistory(schema, { kind: 'b', v: '5' });
  expect(run.root.find('/v')?.value).toBe(5);
  run.advance({ path: '/v', value: 'wrong' });
  expect(run.root.find('/v')?.type).toBe('number');
  expect(run.root.find('/v')?.value).toBe(undefined);
});

it('disposes an inactive child when replacing its owner', () => {
  const schema = alternatives(
    {
      type: 'object',
      properties: { x: { ...stringField, controls: { active: '#/show' } } },
    },
    stringField,
  );
  const form = {
    ...schema,
    properties: { ...schema.properties, show: { type: 'boolean' } },
  } as const;
  const run = compareHistory(form, {
    kind: 'a',
    show: true,
    v: { x: 'discard' },
  });
  run.advance({ path: '/show', value: false });
  expect(run.reference().readings.get('/v/x')?.keptSource).toBe('discard');
  run.advance({ path: '/kind', value: 'b' });
  expect(run.root.inactiveValues).toEqual([]);
  run.advance({ path: '/kind', value: 'a' });
  run.advance({ path: '/show', value: true });
  expect(run.root.find('/v/x')?.value).toBeUndefined();
});

it('bounds selection that reads the raw value of the same field it replaces', () => {
  const schema = {
    type: 'object',
    properties: { flip: { type: 'boolean' } },
    allOf: [
      {
        controls: { active: '!./flip || typeof ./v !== "string"' },
        properties: { v: stringField },
      },
      {
        controls: { active: './flip && typeof ./v === "string"' },
        properties: { v: numberField },
      },
    ],
  } as const;
  const value = { flip: false, v: 'abc' };
  const load = step(schema, undefined, { kind: 'load', value });
  const operation = { path: '/flip', value: true };
  const result = step(schema, load.state, operation);
  expect(result.error?.kind).toBe('solve');
  expect(result.state.committed).toEqual(load.readings);
  const { root, reports } = startSceneRun({ schema }, value);
  const stored = root.find('/v');
  expect(() => root.find('/flip')!.setValue(true)).toThrow();
  expect(reports.some(({ code }) => code.includes('BUDGET'))).toBe(true);
  root.find('/flip')!.setValue(false);
  const recovered = step(schema, result.state, { path: '/flip', value: false });
  expect(root.outputValue).toEqual(recovered.readings.get('')?.output);
  expect(root.find('/v')).toBe(stored);
});

it('keeps a virtual group and resolves its member to the entering record', () => {
  const schema = alternatives(stringField, { ...numberField, default: 7 });
  const form = {
    ...schema,
    properties: { ...schema.properties, w: stringField },
    options: { virtual: { pair: { fields: ['v', 'w'] } } },
  } satisfies AuthoredSchema;
  const run = compareHistory(form, { kind: 'a', v: 'abc', w: 'text' });
  const pair = run.root.find('/pair');
  run.advance({ path: '/kind', value: 'b' });
  expect(run.root.find('/pair')).toBe(pair);
  expect(pair?.value).toEqual([7, 'text']);
  expect(run.root.outputValue).toEqual({ kind: 'b', v: 7, w: 'text' });
});

it('supplies caller input to a replacement selected by a later reaction', () => {
  const schema = alternatives(stringField, { ...numberField, default: 7 });
  const form = {
    ...schema,
    properties: {
      ...schema.properties,
      advance: {
        type: 'boolean',
        controls: {
          injectTo: (value: unknown) =>
            value === true ? { '/kind': 'b' } : {},
        },
      },
    },
  } satisfies AuthoredSchema;
  const run = compareHistory(form, { advance: false, kind: 'a', v: 'abc' });
  run.advance({ path: '', value: { advance: true, kind: 'a', v: 5 } });
  expect(run.root.outputValue).toEqual({ advance: true, kind: 'b', v: 5 });
});

it('bypasses departure resolvers when a different type replaces their instance', () => {
  const calls: unknown[] = [];
  const schema = alternatives(
    {
      ...stringField,
      controls: {
        inactiveValue: (value: unknown) => {
          calls.push(value);
          return 'overridden';
        },
      },
    },
    numberField,
  );
  const run = compareHistory(schema, { kind: 'a', v: 'abc' });
  run.advance({ path: '/kind', value: 'b' });
  expect(calls).toEqual([]);
  run.advance({ path: '/kind', value: 'a' });
  expect(run.root.find('/v')?.value).toBeUndefined();
});
