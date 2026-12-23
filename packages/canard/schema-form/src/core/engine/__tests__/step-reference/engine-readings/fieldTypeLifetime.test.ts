import { expect, it } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';
import { FormWarningCode } from '@/schema-form/errors';

import {
  joinPointer,
  parsePointerSegments,
} from '../../../../../helpers/jsonPointer';
import { SetValueOption, reloadFieldNodeForm } from '../../../../surface';
import type { FieldNode } from '../../../../surface';
import type { AuthoredSchema } from '../../../foundations/types/jsonSchema';
import { expectOwnValue } from '../../fixtures/expectOwnValue';
import { loadAfterReset, readAt } from '../../fixtures/loadAfterReset';
import { restateVacantItems } from '../../fixtures/restateVacantItems';
import {
  type WaveHistory,
  startWaveHistory,
} from '../../fixtures/startWaveHistory';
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

/**
 * Compare every completed operation with the wave reference, and node types and continuation with the step reference.
 * The wave reference has no reset of a subtree; a load of the state the reset leaves judges the address from then on.
 */
function compareHistory(
  schema: AuthoredSchema & Record<string, unknown>,
  value: unknown,
) {
  const { root, reports } = startSceneRun({ schema }, value);
  const load: Settlement = { kind: 'load', value };
  let reference = step(schema, undefined, load);
  let waves: WaveHistory = startWaveHistory(schema, load);
  /** Where the wave reference judges: the whole form, or the address of the last reset. */
  let scope: readonly string[] = [];
  let nodes = new Map<string, { node: FieldNode; instance: number }>();
  const compare = (result: Result) => {
    const readings = restateVacantItems(result.readings);
    expect(readAt(root.outputValue, scope)).toEqual(
      readAt(waves.output(), scope),
    );
    const within = scope.length ? joinPointer(scope) + '/' : '';
    const live = new Map(
      waves.live().map((path) => [joinPointer(path.map(String)), path]),
    );
    const next = new Map<string, { node: FieldNode; instance: number }>();
    for (const path of new Set([...readings.keys(), ...live.keys()])) {
      if (path === '' || !(path + '/').startsWith(within)) continue;
      const node = root.find(path);
      const address = live.get(path);
      if (!address) {
        expect(node, path).toBeNull();
        continue;
      }
      if (!node) throw new Error('Missing live node at ' + path);
      expectOwnValue(node.value, waves.read(address).own, path);
      const reading = readings.get(path);
      if (!reading?.isLive) continue;
      expect(node.type, path).toBe(reading.nodeType);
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

  let original = value;
  const advance = (operation: Settlement, apply?: () => void) => {
    const before = root.outputValue;
    if ('kind' in operation && operation.kind === 'load') {
      original = operation.value;
      scope = [];
    }
    if (apply) apply();
    else if (!('kind' in operation)) {
      const node = operation.path === '' ? root : root.find(operation.path);
      if (!node) throw new Error('Missing write target ' + operation.path);
      node.setValue(operation.value);
    } else throw new Error('Expected an engine driver for ' + operation.kind);
    reference = step(schema, reference.state, operation);
    if ('kind' in operation && operation.kind === 'reset') {
      scope = parsePointerSegments(operation.path).map(String);
      const source = 'twin' in operation ? operation.twin : original;
      waves = startWaveHistory(schema, loadAfterReset(before, source, scope));
    }
    // A write through a lifetime that ended changes nothing.
    else if (!reference.warnings?.includes('detached-write'))
      waves.submit(operation);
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
  'reads the kept source under the other type on both switches (number default %s)',
  (fill) => {
    const schema = alternatives(stringField, { ...numberField, default: fill });
    const run = compareHistory(schema, { kind: 'a', v: 'abc' });
    const old = run.root.find('/v')!;
    const instance = run.reference().readings.get('/v')!.instance;
    run.advance({ path: '/kind', value: 'b' });
    expect(run.root.find('/v')?.value).toBeUndefined();
    expect(run.root.outputValue).toEqual({ kind: 'b' });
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
    expect(run.root.outputValue).toEqual({ kind: 'a', v: '5' });
  },
);

it.each([
  {
    from: { type: 'object', properties: { x: stringField } },
    input: { x: 'old' },
    to: { type: 'array', items: numberField },
    entered: [],
    returned: { x: 'old' },
  },
  {
    from: stringField,
    input: 'old',
    to: { type: 'object', properties: { x: { ...numberField, default: 4 } } },
    entered: { x: 4 },
    returned: undefined,
  },
  {
    from: stringField,
    input: '2',
    to: { type: ['string', 'number'] },
    entered: '2',
    returned: '2',
  },
] as const)(
  'reads the source of a $from.type as $to.type and back',
  ({ from, input, to, entered, returned }) => {
    const schema = alternatives(from, to);
    const run = compareHistory(schema, { kind: 'a', v: input });
    run.advance({ path: '/kind', value: 'b' });
    expect(run.root.find('/v')?.value).toEqual(entered);
    run.advance({ path: '/kind', value: 'a' });
    expect(run.root.outputValue).toEqual({ kind: 'a', v: returned });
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
        inject: (value) => ({ '/receipt': value }),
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

it('reads a kept source under a different type with or without an inactive interval', () => {
  const schema = {
    type: 'object',
    properties: { a: { type: 'boolean' }, b: { type: 'boolean' } },
    allOf: [
      {
        controls: { active: './a' },
        properties: { v: stringField },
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
  staged.advance({ path: '', value: { v: 'kept-write' }, merge: true }, () =>
    staged.root.setValue({ v: 'kept-write' }, SetValueOption.Merge),
  );
  direct.advance({ path: '', value: { a: false, b: true } });
  staged.advance({ path: '/b', value: true });
  expect(direct.root.outputValue).toEqual({ a: false, b: true });
  // The field was hidden before it appeared as a number, so its unreadable original gives way to the default.
  expect(staged.root.outputValue).toEqual({ a: false, b: true, v: 7 });
  expect(staged.root.inactiveValues).toEqual([]);
  for (const run of [direct, staged]) {
    run.advance({ path: '', value: { a: true, b: false } });
    expect(run.root.outputValue).toEqual({ a: true, b: false });
  }
});

it.each(['items', 'prefixItems'] as const)(
  'reads the kept source at a selected %s position under its new type',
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
    expect(run.root.outputValue).toEqual({ numeric: true, list: [undefined] });
    run.advance({ path: '/numeric', value: false });
    expect(run.root.outputValue).toEqual({ numeric: false, list: ['old'] });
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
          inject: (kind) => (kind === 'b' ? { '/kind': 'a' } : {}),
        },
      },
    },
  } satisfies AuthoredSchema;
  const run = compareHistory(form, { kind: 'a', v: 'abc' });
  run.advance({ path: '/kind', value: 'b' });
  expect(run.root.outputValue).toEqual({ kind: 'a', v: 'abc' });
});

it('reads one source under each type a batch selects', () => {
  const schema = alternatives(
    { ...stringField, default: 'A' },
    { ...numberField, default: 7 },
  );
  const run = compareHistory(schema, { kind: 'a', v: 'abc' });
  run.root.batch(() => {
    run.advance({ path: '/kind', value: 'b' });
    expect(run.root.find('/v')?.value).toBeUndefined();
    run.advance({ path: '/kind', value: 'a' });
    expect(run.root.find('/v')?.value).toBe('abc');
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

it('keeps the source of a hidden child while its owner has another type', () => {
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
  expect(run.root.find('/v/x')?.value).toBe('discard');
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
          inject: (value: unknown) => (value === true ? { '/kind': 'b' } : {}),
        },
      },
    },
  } satisfies AuthoredSchema;
  const run = compareHistory(form, { advance: false, kind: 'a', v: 'abc' });
  run.advance({ path: '', value: { advance: true, kind: 'a', v: 5 } });
  expect(run.root.outputValue).toEqual({ advance: true, kind: 'b', v: 5 });
});
