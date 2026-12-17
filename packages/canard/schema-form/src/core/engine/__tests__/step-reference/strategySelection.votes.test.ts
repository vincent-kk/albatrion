import { expect, it } from 'vitest';

import { step } from './step';
import type { Reading, Result, Schema, Switches } from './types';

/** An admitted branch interprets x, which remains opaque under terminal strategy. */
const branch = {
  type: 'object',
  properties: { x: { type: 'number' } },
} as const;
/** An explicit terminal statement backed by the same object routes. */
const terminal = { ...branch, options: { terminal: true } };
/** A named input whose declaration can contribute a mount verdict. */
const editor = { ...branch, presentation: { FieldInput: () => null } };
/** An authored selector shared by the independent mounts. */
const flag = { type: 'boolean' };
/** A reading that distinguishes composition from opaque ownership. */
const rawObject = { x: '2' };
/** The child interprets the same supplied value as a number. */
const composedObject = { x: 2 };
/** Terminal detection only considers the schema presented by the mount. */
const detectEditor: NonNullable<Switches['terminalVerdict']> = ({
  presentation,
}) =>
  typeof presentation === 'object' &&
  presentation !== null &&
  'FieldInput' in presentation &&
  typeof presentation.FieldInput === 'function';

/**
 * Place a declaration and its selected overlays at the named field p.
 * @param base - Optional declaration that admits p without an overlay.
 * @param overlays - Authored host fragments in declaration order.
 * @returns Form with two independent selectors and the named field under test.
 */
function named(base?: Schema, overlays: readonly Schema[] = []): Schema {
  return {
    type: 'object',
    properties: { a: flag, b: flag, ...(base && { p: base }) },
    allOf: overlays,
  };
}

/**
 * Declare a named field in a selected host fragment.
 * @param active - Expression relative to the enclosing object.
 * @param p - Declaration selected at p.
 * @returns Host fragment supplying p when the expression holds.
 */
function overlay(active: string, p: Schema): Schema {
  return { controls: { active }, properties: { p } };
}

/**
 * Pin the published behavior and both value channels at a selected boundary.
 * @param result - Completed load or settlement.
 * @param path - Address of the host under test.
 * @param expected - Live strategy, kind, local value and output from the case table.
 * @param children - Direct live children and their literal local readings.
 */
function expectField(
  result: Result,
  path: string,
  expected: Pick<Reading, 'strategy' | 'nodeType' | 'value' | 'output'>,
  children: Readonly<Record<string, unknown>>,
): void {
  expect(result.error).toBeUndefined();
  expect(result.readings.get(path)).toMatchObject({
    isLive: true,
    ...expected,
  });
  const descendants = [...result.readings].filter(
    ([address, reading]) => reading.isLive && address.startsWith(path + '/'),
  );
  const direct = descendants.filter(
    ([address]) => address.lastIndexOf('/') === path.length,
  );
  expect(
    Object.fromEntries(
      direct.map(([address, { value }]) => [
        address.slice(path.length + 1),
        value,
      ]),
    ),
  ).toEqual(children);
  if (expected.strategy === 'terminal')
    expect(
      [...result.readings.keys()].filter((address) =>
        address.startsWith(path + '/'),
      ),
    ).toEqual([]);
}

/**
 * Check a present object field and its separately published root output.
 * @param schema - Form with flags a and b and an object at p.
 * @param a - First gate's input on this fresh mount.
 * @param b - Second gate's input on this fresh mount.
 * @param strategy - Literal strategy predicted for the fixed selection.
 * @returns Mount result for metadata assertions when needed.
 */
function expectNamed(
  schema: Schema,
  a: boolean,
  b: boolean,
  strategy: 'branch' | 'terminal',
): Result {
  const result = step(
    schema,
    undefined,
    {
      kind: 'load',
      value: { a, b, p: rawObject },
    },
    { terminalVerdict: detectEditor },
  );
  const value = strategy === 'branch' ? composedObject : rawObject;
  expectField(
    result,
    '/p',
    { strategy, nodeType: 'object', value, output: value },
    strategy === 'branch' ? { x: 2 } : {},
  );
  expect(result.readings.get('')?.output).toEqual({ a, b, p: value });
  return result;
}

it('lets a selected property overlay with a terminal statement decide over an abstaining base', () => {
  const schema = named(
    {
      ...branch,
      properties: {
        x: { type: 'number', controls: { active: '@.admitChild()' } },
      },
    },
    [overlay('./a', { options: { terminal: true } })],
  );
  const calls: boolean[] = [];
  for (const enabled of [false, true]) {
    const result = step(schema, undefined, {
      kind: 'load',
      value: { a: enabled, b: false, p: rawObject },
      context: {
        admitChild: () => {
          calls.push(enabled);
          return true;
        },
      },
    });
    const value = enabled ? rawObject : composedObject;
    expectField(
      result,
      '/p',
      {
        strategy: enabled ? 'terminal' : 'branch',
        nodeType: 'object',
        value,
        output: value,
      },
      enabled ? {} : { x: 2 },
    );
    expect(result.readings.get('')?.output).toEqual({ a: enabled, b: false, p: value });
  }
  expect(calls).toContain(false);
  expect(calls).not.toContain(true);
  const fullOverlay = named(branch, [overlay('./a', terminal)]);
  expectNamed(fullOverlay, false, false, 'branch');
  expectNamed(fullOverlay, true, false, 'terminal');
});

it('selects the property strategy from the discriminator arm on fresh loads', () => {
  const schema = {
    type: 'object',
    properties: { tag: { type: 'string' } },
    controls: { discriminator: 'tag' },
    oneOf: [
      { properties: { tag: { const: 'simple' }, p: terminal } },
      { properties: { tag: { const: 'parts' }, p: branch } },
    ],
  };
  for (const [tag, strategy, value, children] of [
    ['simple', 'terminal', rawObject, {}],
    ['parts', 'branch', composedObject, { x: 2 }],
  ] as const) {
    const result = step(schema, undefined, {
      kind: 'load',
      value: { tag, p: rawObject },
    });
    expectField(
      result,
      '/p',
      { strategy, nodeType: 'object', value, output: value },
      children,
    );
    expect(result.readings.get('')?.output).toEqual({ tag, p: value });
  }
});

it.each(['anyOf', 'allOf'] as const)(
  'reduces independent selected %s statements',
  (keyword) => {
    const schema: Schema = {
      type: 'object',
      properties: { a: flag, b: flag },
      [keyword]: [overlay('./a', terminal), overlay('./b', branch)],
    };
    expectNamed(schema, true, false, 'terminal');
    expectNamed(schema, true, true, 'terminal');
    expectNamed(schema, false, true, 'branch');
    const result = step(schema, undefined, {
      kind: 'load',
      value: { a: false, b: false, p: rawObject },
    });
    expect(result.readings.get('/p')?.isLive).toBe(false);
    expect(result.readings.get('/p')?.strategy).toBeUndefined();
    expect(result.readings.get('/p/x')?.isLive ?? false).toBe(false);
    expect(result.readings.get('/p')?.output).toBeUndefined();
    expect(result.readings.get('')?.output).toEqual({ a: false, b: false });
  },
);

it('combines explicit and editor statements in either order and lets an explicit false veto', () => {
  for (const paired of [editor, { ...editor, options: { terminal: false } }]) {
    for (const pair of [
      [terminal, paired],
      [paired, terminal],
    ]) {
      expectNamed(
        named(
          undefined,
          pair.map((member) => overlay('./a', member)),
        ),
        true,
        false,
        'options' in paired ? 'branch' : 'terminal',
      );
    }
  }
});

it.each(['oneOf', 'anyOf'] as const)(
  'uses the sole structural %s facet',
  (keyword) => {
    expectNamed(
      {
        type: 'object',
        properties: { a: flag, b: flag },
        [keyword]: [
          { properties: { p: terminal } },
          { properties: { other: flag } },
        ],
      },
      false,
      false,
      'terminal',
    );
  },
);

it.each(['oneOf', 'anyOf'] as const)(
  'takes no strategy votes from several unselected %s shapes',
  (keyword) => {
    for (const second of [branch, terminal]) {
      expectNamed(
        {
          type: 'object',
          properties: { a: flag, b: flag },
          [keyword]: [
            { properties: { a: { const: true }, p: terminal } },
            { properties: { a: { const: false }, p: second } },
          ],
        },
        true,
        false,
        'branch',
      );
    }
  },
);

it('takes a selected statement from an allOf fragment on the field itself', () => {
  const schema = named({
    ...branch,
    allOf: [{ controls: { active: '../a' }, options: { terminal: true } }],
  });
  expectNamed(schema, false, false, 'branch');
  expectNamed(schema, true, false, 'terminal');
});

it('captures declaration-local editor verdicts once, including an explicit undefined option', () => {
  const schema = named(undefined, [
    overlay('!./a', branch),
    overlay('./a', { ...editor, options: { terminal: undefined } }),
  ]);
  const paths: string[] = [];
  const terminalVerdict: typeof detectEditor = (declaration, path) => {
    paths.push(path);
    return detectEditor(declaration, path);
  };
  const loaded = step(
    schema,
    undefined,
    {
      kind: 'load',
      value: { a: true, b: false, p: rawObject },
    },
    { terminalVerdict },
  );
  const changed = step(
    schema,
    loaded.state,
    { path: '/b', value: true },
    {
      terminalVerdict: () => {
        throw new Error('The verdict is fixed for the mount');
      },
    },
  );
  for (const [result, b] of [
    [loaded, false],
    [changed, true],
  ] as const) {
    expectField(
      result,
      '/p',
      {
        strategy: 'terminal',
        nodeType: 'object',
        value: rawObject,
        output: rawObject,
      },
      {},
    );
    expect(result.readings.get('')?.output).toEqual({
      a: true,
      b,
      p: rawObject,
    });
  }
  expect(paths).toEqual([
    '#',
    '#/allOf/0',
    '#/allOf/1',
    '#/allOf/0/properties/p',
    '#/allOf/1/properties/p',
  ]);
  expectNamed(schema, false, false, 'branch');
  expectNamed(named(branch), true, false, 'branch');
});

it('leaves a terminal statement intact under a selected title overlay', () => {
  expectNamed(
    named(terminal, [overlay('./a', { title: 'Value' })]),
    true,
    false,
    'terminal',
  );
});

it('lets a reference holder veto the named input on its referenced declaration', () => {
  const holder = { $ref: '#/$defs/editor' };
  expectNamed(
    { ...named(holder), $defs: { editor } },
    false,
    false,
    'terminal',
  );
  expectNamed(
    {
      ...named({ ...holder, options: { terminal: false } }),
      $defs: { editor },
    },
    false,
    false,
    'branch',
  );
  const paths: string[] = [];
  const result = step(
    {
      type: 'object',
      properties: { p: holder, q: holder },
      $defs: { editor },
    },
    undefined,
    { kind: 'load', value: { p: rawObject, q: rawObject } },
    {
      terminalVerdict: (schema, path) => {
        paths.push(path);
        return detectEditor(schema, path);
      },
    },
  );
  for (const path of ['/p', '/q'])
    expectField(
      result,
      path,
      {
        strategy: 'terminal',
        nodeType: 'object',
        value: rawObject,
        output: rawObject,
      },
      {},
    );
  expect(paths.filter((path) => path === '#/$defs/editor')).toEqual([
    '#/$defs/editor',
  ]);
  expect(result.readings.get('')?.output).toEqual({
    p: rawObject,
    q: rawObject,
  });
});

it('keeps the editor vote only when the selected explicit branch veto is absent', () => {
  const schema = named(editor, [
    overlay('./a', { options: { terminal: false } }),
  ]);
  expectNamed(schema, false, false, 'terminal');
  expectNamed(schema, true, false, 'branch');
});

it('preserves authored metadata precedence independently of the strategy veto', () => {
  for (const [first, last] of [
    [false, true],
    [true, false],
  ]) {
    const options: unknown[] = [];
    const result = expectNamed(
      named(
        {
          ...branch,
          options: { terminal: first },
          controls: {
            injectTo: (_: unknown, { jsonSchema }: { jsonSchema: Schema }) => {
              options.push(jsonSchema.options);
              return {};
            },
          },
        },
        [overlay('./a', { options: { terminal: last } })],
      ),
      true,
      false,
      'branch',
    );
    expect(
      result.state.committedCallbacks?.schemas.get('/p')?.jsonSchema,
    ).toMatchObject({ options: { terminal: last } });
    expect(options).toEqual([{ terminal: last }]);
  }
});

it('uses each list row’s own selection without a strategy change on a moved row', () => {
  const schema = {
    type: 'array',
    items: {
      type: 'object',
      properties: { a: flag },
      allOf: [overlay('./a', terminal), overlay('!./a', branch)],
    },
  };
  const loaded = step(schema, undefined, {
    kind: 'load',
    value: [
      { a: false, p: rawObject },
      { a: true, p: rawObject },
    ],
  });
  const moved = step(schema, loaded.state, {
    kind: 'insert',
    path: '',
    index: 0,
    value: { a: false, p: { x: 1 } },
  });
  expectField(
    moved,
    '/1/p',
    {
      strategy: 'branch',
      nodeType: 'object',
      value: composedObject,
      output: composedObject,
    },
    { x: 2 },
  );
  expectField(
    moved,
    '/2/p',
    {
      strategy: 'terminal',
      nodeType: 'object',
      value: rawObject,
      output: rawObject,
    },
    {},
  );
  expect(moved.readings.get('/2/p')?.instance).toBe(
    loaded.readings.get('/1/p')?.instance,
  );
  expect(moved.readings.get('')?.output).toEqual([
    { a: false, p: { x: 1 } },
    { a: false, p: composedObject },
    { a: true, p: rawObject },
  ]);
});

it.each(['property', 'items', 'prefixItems'] as const)(
  'reads strategy from the deciding row at a %s binding',
  (position) => {
    for (const [p, strategy, value, children] of [
      [branch, 'branch', composedObject, { x: 2 }],
      [terminal, 'terminal', rawObject, {}],
      [
        { type: ['object', 'string'], properties: branch.properties },
        'branch',
        composedObject,
        { x: 2 },
      ],
      [{ type: ['object', 'string'] }, 'terminal', rawObject, {}],
    ] as const) {
      const schema: Schema =
        position === 'property'
          ? named(undefined, [overlay('./a', p), overlay('./b', branch)])
          : named({
              type: 'array',
              allOf: [
                {
                  controls: { active: '../a' },
                  [position]: position === 'items' ? p : [p],
                },
                {
                  controls: { active: '../b' },
                  [position]: position === 'items' ? branch : [branch],
                },
              ],
            });
      const result = step(schema, undefined, {
        kind: 'load',
        value: {
          a: true,
          b: true,
          p: position === 'property' ? rawObject : [rawObject],
        },
      });
      const nodeType = p.type === 'object' ? 'object' : 'union';
      expectField(
        result,
        position === 'property' ? '/p' : '/p/0',
        { strategy, nodeType, value, output: value },
        children,
      );
      expect(result.readings.get('')?.output).toEqual({
        a: true,
        b: true,
        p: position === 'property' ? value : [value],
      });
    }
  },
);

it('keeps an accepted scalar whole in either strategy of a child-bearing union', () => {
  for (const strategy of ['branch', 'terminal'] as const) {
    const result = step(
      named({
        ...branch,
        type: ['object', 'string'],
        options: { terminal: strategy === 'terminal' },
      }),
      undefined,
      { kind: 'load', value: { p: 'word' } },
    );
    expectField(
      result,
      '/p',
      {
        strategy,
        nodeType: 'union',
        value: 'word',
        output: 'word',
      },
      {},
    );
    expect(result.readings.get('')?.output).toEqual({ p: 'word' });
  }
});

it('admits an empty child place when a branch union rejects its source', () => {
  const result = step(
    named({ ...branch, type: ['object', 'string'] }),
    undefined,
    { kind: 'load', value: { p: [] } },
  );
  expectField(
    result,
    '/p',
    {
      strategy: 'branch',
      nodeType: 'union',
      value: {},
      output: undefined,
    },
    { x: undefined },
  );
  expect(result.readings.get('')?.output).toEqual({});
});

it('decides replacement by node type before the selected array strategy', () => {
  const schema = named(undefined, [
    overlay('!./a', {
      type: 'object',
      properties: { '0': { type: 'number' } },
    }),
    overlay('./a', {
      type: 'array',
      items: { type: 'number' },
      options: { terminal: true },
    }),
  ]);
  const loaded = step(schema, undefined, {
    kind: 'load',
    value: { a: false, p: { '0': 2 } },
  });
  expectField(
    loaded,
    '/p',
    {
      strategy: 'branch',
      nodeType: 'object',
      value: { '0': 2 },
      output: { '0': 2 },
    },
    { '0': 2 },
  );
  const replaced = step(schema, loaded.state, { path: '/a', value: true });
  expectField(
    replaced,
    '/p',
    {
      strategy: 'terminal',
      nodeType: 'array',
      value: undefined,
      output: undefined,
    },
    {},
  );
  expect(replaced.readings.get('')?.output).toEqual({ a: true });
  expect(replaced.readings.get('/p')?.instance).not.toBe(
    loaded.readings.get('/p')?.instance,
  );
  const supplied = step(schema, loaded.state, {
    path: '',
    value: { a: true, p: [4] },
  });
  expectField(
    supplied,
    '/p',
    {
      strategy: 'terminal',
      nodeType: 'array',
      value: [4],
      output: [4],
    },
    {},
  );
  expect(supplied.readings.get('')?.output).toEqual({ a: true, p: [4] });
  const returned = step(schema, supplied.state, { path: '/a', value: false });
  expectField(
    returned,
    '/p',
    {
      strategy: 'branch',
      nodeType: 'object',
      value: {},
      output: undefined,
    },
    { '0': undefined },
  );
  expect(returned.readings.get('')?.output).toEqual({ a: false });
});
