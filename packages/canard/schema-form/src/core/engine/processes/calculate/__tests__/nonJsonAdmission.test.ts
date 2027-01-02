import { runInNewContext } from 'node:vm';

import { expect, it, vi } from 'vitest';

import { getObjectKeys } from '@winglet/common-utils/object';

import { type FormErrorReporter, FormWarningCode } from '@/schema-form/errors';

import {
  type DispatchTestNode,
  createDispatchTree,
} from '../../../__tests__/fixtures/createDispatchTree';
import type { BlueprintSchema } from '../../../structures/blueprint';
import {
  dispatchContextChange,
  dispatchInsert,
  dispatchMount,
  dispatchPush,
  dispatchResetForm,
  dispatchResetSubtree,
  dispatchSetValue,
} from '../../dispatch';

const callback = () => undefined;
const shared = { n: 1 };
class Example {
  readonly n = 1;
}
const values: readonly (readonly [string, unknown])[] = [
  ['fn-object', { callback }],
  ['fn-array-item', [{ callback }]],
  ['Date', new Date(0)],
  ['File', new File(['content'], 'test.txt')],
  ['class', new Example()],
  ['undefined-key', { u: undefined }],
  ['NaN', NaN],
  ['bigint', 3n],
  ['symbol', Symbol('s')],
  ['shared-siblings', { a: shared, b: shared }],
];

const terminal = {
  type: ['object', 'array', 'number'],
  options: { terminal: true, omitEmpty: false },
} satisfies BlueprintSchema;
const branch: BlueprintSchema = {
  type: 'object',
  properties: { declared: terminal },
};
const list: BlueprintSchema = {
  type: 'array',
  items: terminal,
};
const wholeList: BlueprintSchema = {
  type: 'array',
  items: terminal,
  options: { terminal: true },
};
const rootSchema = (field: BlueprintSchema) =>
  ({
    type: 'object',
    properties: { field, keep: { type: 'string' } },
  }) satisfies BlueprintSchema;

function repr(value: unknown, ancestors: unknown[] = []): string {
  if (value === undefined) return 'undefined';
  if (typeof value === 'function') return '[function]';
  if (typeof value === 'symbol' || typeof value === 'bigint')
    return String(value) + (typeof value === 'bigint' ? 'n' : '');
  if (typeof value === 'number' && !Number.isFinite(value))
    return String(value);
  if (value instanceof Date) return '[Date]';
  if (value instanceof File) return '[File]';
  if (value instanceof Example) return '[class]';
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (ancestors.includes(value)) return '[cycle]';
  const next = [...ancestors, value];
  if (Array.isArray(value))
    return '[' + value.map((item) => repr(item, next)).join(',') + ']';
  return (
    '{' +
    Object.keys(value)
      .map((key) => key + ':' + repr(Reflect.get(value, key), next))
      .join(',') +
    '}'
  );
}

const sites = getObjectKeys({
  terminal: true,
  declared: true,
  undeclared: true,
  'branch-push': true,
  'terminal-push': true,
  'branch-insert': true,
  'terminal-insert': true,
  mount: true,
  reset: true,
  default: true,
  inject: true,
  derived: true,
});
type Site = (typeof sites)[number];

function observe(site: Site, value: unknown): string[] {
  let schema: BlueprintSchema = rootSchema(terminal);
  if (site === 'declared' || site === 'undeclared') schema = rootSchema(branch);
  if (site.startsWith('branch-')) schema = rootSchema(list);
  if (site.startsWith('terminal-')) schema = rootSchema(wholeList);
  if (site === 'default') schema = rootSchema({ ...terminal, default: value });
  if (site === 'derived')
    schema = rootSchema({ ...terminal, controls: { derived: '@.provide()' } });
  if (site === 'inject')
    schema = {
      type: 'object',
      properties: {
        field: terminal,
        keep: { type: 'string' },
        trigger: {
          type: 'boolean',
          controls: {
            inject: (flag: unknown) => (flag ? { '/field': value } : {}),
          },
        },
      },
    };
  const report = vi.fn<FormErrorReporter['report']>();
  let root: DispatchTestNode | undefined;
  let target: DispatchTestNode | undefined;
  let returned: unknown;
  let error: unknown;
  try {
    const created = createDispatchTree(schema, undefined, undefined, {
      hasConsumer: () => true,
      report,
    });
    root = created.root;
    if (site === 'derived') root.runtime.context = { provide: () => 0 };
    dispatchMount(
      root,
      site === 'mount' ? { field: value, keep: 'new' } : { keep: 'old' },
    );
    target = root.__childrenByName__?.field;
    if (!target) throw Error('Missing field');
    if (site !== 'mount' && site !== 'default') report.mockClear();
    switch (site) {
      case 'terminal':
        dispatchSetValue(target, value);
        break;
      case 'declared':
        dispatchSetValue(target, { declared: value });
        break;
      case 'undeclared':
        dispatchSetValue(target, { extra: value });
        break;
      case 'branch-push':
      case 'terminal-push':
        returned = dispatchPush(target, value);
        break;
      case 'branch-insert':
      case 'terminal-insert':
        returned = dispatchInsert(target, 0, value);
        break;
      case 'reset':
        dispatchResetForm(root, { field: value, keep: 'new' });
        break;
      case 'derived':
        dispatchContextChange(root, { provide: () => value });
        break;
      case 'inject': {
        const trigger = root.__childrenByName__?.trigger;
        if (!trigger) throw Error('Missing trigger');
        dispatchSetValue(trigger, true);
        break;
      }
    }
  } catch (cause) {
    error = cause;
  }
  const field =
    site === 'declared' ? target?.__childrenByName__?.declared : target;
  const item = site.startsWith('branch-')
    ? field?.__childrenByName__?.[0]
    : undefined;
  return [
    repr(field && Reflect.get(field, 'source')),
    repr(field?.__value__),
    repr(root?.__outputValue__),
    String(field && Reflect.get(field, 'isMisfit')),
    report.mock.calls
      .map(([record]) => record.code + '@' + (record.path ?? '(none)'))
      .join(',') || '-',
    repr(returned),
    error instanceof Error ? error.message.replace(/\t/g, ' ') : '-',
    repr(item && Reflect.get(item, 'source')),
    repr(item?.__value__),
  ];
}

it('stores and reads each acyclic input according to the value and field strategy', () => {
  for (const [id, value] of values) {
    for (const site of sites) {
      const label = `${id} at ${site}`;
      const [source, reading, output, misfit, reports, result, error] = observe(
        site,
        value,
      );
      const data = repr(value);
      const branchArray = site.startsWith('branch-');
      const terminalArray = site.startsWith('terminal-');
      const extra = site === 'undeclared';
      const array = branchArray || terminalArray;
      const rejected = id === 'NaN' || id === 'bigint' || id === 'symbol';
      const expectedSource = extra
        ? `{extra:${data}}`
        : array
          ? `[${data}]`
          : data;
      const expectedReading =
        !rejected || extra || terminalArray
          ? expectedSource
          : branchArray
            ? '[null]'
            : 'undefined';
      const field =
        expectedReading === 'undefined'
          ? ''
          : `field:${site === 'declared' ? `{declared:${expectedReading}}` : expectedReading},`;
      const keep = site === 'mount' || site === 'reset' ? 'new' : 'old';
      const trigger = site === 'inject' ? ',trigger:true' : '';
      const warns =
        !extra &&
        (['fn-object', 'fn-array-item', 'Date', 'undefined-key'].includes(id) ||
          (terminalArray && rejected));
      const path = branchArray
        ? '/field/0'
        : site === 'declared'
          ? '/field/declared'
          : '/field';
      expect(source, label).toBe(expectedSource);
      expect(reading, label).toBe(expectedReading);
      expect(output, label).toBe(`{${field}keep:"${keep}"${trigger}}`);
      expect(misfit, label).toBe(String(rejected && !extra && !array));
      expect(result, label).toBe(array ? '1' : 'undefined');
      expect(error, label).toBe('-');
      expect(
        reports
          .split(',')
          .filter((record) =>
            record.startsWith(FormWarningCode.NonJsonWholeValue),
          ),
        label,
      ).toEqual(warns ? [FormWarningCode.NonJsonWholeValue + '@' + path] : []);
    }
  }
});

it('refuses a cycle and reports the original input address on every route', () => {
  const cycle: Record<string, unknown> = {};
  cycle.self = cycle;
  for (const site of sites) {
    for (const value of [cycle, { cycle }]) {
      const [source, reading, output, , reports, , error] = observe(
        site,
        value,
      );
      const load = site === 'mount' || site === 'reset';
      const array = site.endsWith('push') || site.endsWith('insert');
      const path = load ? '' : array ? '/field/0' : '/field';
      const warning = [FormWarningCode.NonJsonWholeValue + '@' + path];
      expect(
        reports
          .split(',')
          .filter((record) =>
            record.startsWith(FormWarningCode.NonJsonWholeValue),
          ),
        site,
      ).toEqual(warning);
      expect(error, site).toBe('-');
      expect(source, site).toBe(site === 'derived' ? '0' : 'undefined');
      expect(reading, site).toBe(
        site === 'derived'
          ? '0'
          : site === 'undeclared'
            ? '{}'
            : site.startsWith('branch-')
              ? '[]'
              : 'undefined',
      );
      expect(output, site).toBe(
        load
          ? '{}'
          : site === 'derived'
            ? '{field:0,keep:"old"}'
            : site === 'inject'
              ? '{keep:"old",trigger:true}'
              : '{keep:"old"}',
      );
    }
  }
});

it('spends a cyclic default once per field lifetime or load', () => {
  const cycle: Record<string, unknown> = {};
  cycle.self = cycle;
  const report = vi.fn<FormErrorReporter['report']>();
  const { root } = createDispatchTree(
    {
      type: 'object',
      properties: {
        enabled: { type: 'boolean' },
        keep: { type: 'string' },
        field: {
          ...terminal,
          controls: { active: '../enabled === true' },
          default: cycle,
        },
      },
    },
    undefined,
    undefined,
    { hasConsumer: () => true, report },
  );
  const warnings = () =>
    report.mock.calls
      .map(([record]) => record)
      .filter(({ code }) => code === FormWarningCode.NonJsonWholeValue)
      .map(({ path }) => path);

  dispatchMount(root, { enabled: true });
  expect(warnings()).toEqual(['/field']);
  const sibling = root.__childrenByName__?.keep;
  const enabled = root.__childrenByName__?.enabled;
  if (!sibling || !enabled) throw new Error('Expected the controlling fields');
  dispatchSetValue(sibling, 'new');
  expect(warnings()).toEqual(['/field']);
  dispatchSetValue(enabled, false);
  expect(warnings()).toEqual(['/field']);
  dispatchSetValue(enabled, true);
  expect(warnings()).toEqual(['/field', '/field']);
  const field = root.__childrenByName__?.field;
  if (!field) throw new Error('Expected the returning field');
  dispatchResetSubtree(field);
  expect(warnings()).toEqual(['/field', '/field', '/field']);
  dispatchResetForm(root, { enabled: true });
  expect(warnings()).toEqual(['/field', '/field', '/field', '/field']);
  dispatchSetValue(sibling, 'later');
  expect(warnings()).toEqual(['/field', '/field', '/field', '/field']);
});

it('reports the cyclic default of an object once each time the object appears, and not again below it', () => {
  const cycle: Record<string, unknown> = {};
  cycle.self = cycle;
  const report = vi.fn<FormErrorReporter['report']>();
  const { root } = createDispatchTree(
    {
      type: 'object',
      properties: {
        enabled: { type: 'boolean' },
        field: {
          type: 'object',
          properties: { self: { type: 'object' } },
          controls: { active: '../enabled === true' },
          default: cycle,
        },
      },
    },
    undefined,
    undefined,
    { hasConsumer: () => true, report },
  );
  const warnings = () =>
    report.mock.calls
      .filter(([{ code }]) => code === FormWarningCode.NonJsonWholeValue)
      .map(([{ path }]) => path);

  dispatchMount(root, { enabled: true });
  expect(warnings()).toEqual(['/field']);
  const enabled = root.__childrenByName__?.enabled;
  if (!enabled) throw new Error('Expected the controlling field');
  dispatchSetValue(enabled, false);
  expect(warnings()).toEqual(['/field']);
  dispatchSetValue(enabled, true);
  expect(warnings()).toEqual(['/field', '/field']);
});

it('releases a formula after refusing its selected load default', () => {
  const cycle: Record<string, unknown> = {};
  cycle.self = cycle;
  const { root } = createDispatchTree(
    rootSchema({
      type: 'number',
      default: cycle,
      controls: { derived: '42' },
    }),
  );

  dispatchMount(root, {});
  expect(root.__outputValue__).toEqual({ field: 42 });
});

it('copies repeated siblings without inspecting ignored or opaque edges', () => {
  const shared = { n: 1 };
  const report = vi.fn<FormErrorReporter['report']>();
  const { root } = createDispatchTree(
    { type: 'object' },
    undefined,
    undefined,
    { hasConsumer: () => true, report },
  );
  const opaque = { [Symbol.toStringTag]: 'Opaque' };
  Object.defineProperty(opaque, 'self', { value: opaque, enumerable: true });
  const value = { a: shared, b: shared, opaque };
  Object.defineProperty(value, 'ignored', { value });
  dispatchMount(root, value);
  const output: unknown = root.__outputValue__;
  if (!output || typeof output !== 'object')
    throw new Error('Expected object data');
  const first: unknown = Reflect.get(output, 'a');
  const second: unknown = Reflect.get(output, 'b');
  expect(first).toEqual(shared);
  expect(second).toEqual(shared);
  expect(first).not.toBe(shared);
  expect(first).not.toBe(second);
  expect(Reflect.get(output, 'opaque')).toBe(opaque);
  expect(Reflect.has(output, 'ignored')).toBe(false);
  expect(
    report.mock.calls.filter(
      ([{ code }]) => code === FormWarningCode.NonJsonWholeValue,
    ),
  ).toEqual([]);
});

it('publishes a copied foreign record and the original tagged leaf', () => {
  const foreign: unknown = runInNewContext('({ n: 1 })');
  const tagged = { n: 2, [Symbol.toStringTag]: 'Opaque' };
  const { root } = createDispatchTree({ type: 'object' });
  dispatchMount(root, { foreign, tagged });
  const output: unknown = root.__outputValue__;
  if (!output || typeof output !== 'object')
    throw new Error('Expected object data');
  expect(Reflect.get(output, 'foreign')).toEqual({ n: 1 });
  expect(Reflect.get(output, 'foreign')).not.toBe(foreign);
  expect(Reflect.get(output, 'tagged')).toBe(tagged);
});
