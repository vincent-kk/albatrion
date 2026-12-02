import { expect, it, vi } from 'vitest';

import type { FormErrorReporter } from '@/schema-form/errors';

import {
  type DispatchTestNode,
  createDispatchTree,
} from '../../__tests__/fixtures/createDispatchTree';
import type { BlueprintSchema } from '../../blueprint';
import {
  dispatchContextChange,
  dispatchInsert,
  dispatchMount,
  dispatchPush,
  dispatchResetForm,
  dispatchSetValue,
} from '../../write';

const callback = () => undefined;
class Example {
  readonly n = 1;
}
const values = [
  ['fn-object', { callback }],
  ['fn-array-item', [{ callback }]],
  ['Date', new Date(0)],
  ['File', new File(['content'], 'test.txt')],
  ['class', new Example()],
  ['undefined-key', { u: undefined }],
  ['NaN', NaN],
  ['bigint', 3n],
  ['symbol', Symbol('s')],
] as const;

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
    return '[' + value.map((v) => repr(v, next)).join(',') + ']';
  return (
    '{' +
    Object.keys(value)
      .map((k) => k + ':' + repr(Reflect.get(value, k), next))
      .join(',') +
    '}'
  );
}

const sites = [
  'terminal',
  'declared',
  'undeclared',
  'branch-push',
  'terminal-push',
  'branch-insert',
  'terminal-insert',
  'mount',
  'reset',
  'default',
  'injectTo',
  'derived',
] as const;
type Site = (typeof sites)[number];

function observe(site: Site, value: unknown): string[] {
  let schema: BlueprintSchema = rootSchema(terminal);
  if (site === 'declared' || site === 'undeclared') schema = rootSchema(branch);
  if (site.startsWith('branch-')) schema = rootSchema(list);
  if (site.startsWith('terminal-')) schema = rootSchema(wholeList);
  if (site === 'default') schema = rootSchema({ ...terminal, default: value });
  if (site === 'derived')
    schema = rootSchema({ ...terminal, controls: { derived: '@.provide()' } });
  if (site === 'injectTo')
    schema = {
      type: 'object',
      properties: {
        field: terminal,
        keep: { type: 'string' },
        trigger: {
          type: 'boolean',
          controls: {
            injectTo: (flag: unknown) => (flag ? { '/field': value } : {}),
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
      case 'injectTo': {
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

it('keeps supported leaves on every input route', () => {
  const leaves = values.filter(([id]) =>
    [
      'fn-object',
      'fn-array-item',
      'Date',
      'File',
      'class',
      'bigint',
      'symbol',
    ].includes(id),
  );
  const differences: string[] = [];
  for (const [id, value] of leaves) {
    for (const site of sites) {
      const [source, , , , , , error] = observe(site, value);
      const data = repr(value);
      const expected =
        site === 'undeclared'
          ? `{extra:${data}}`
          : site.endsWith('push') || site.endsWith('insert')
            ? `[${data}]`
            : data;
      if (source !== expected || error !== '-')
        differences.push(
          `${id} ${site}: expected ${expected}, received ${source}, ${error}`,
        );
    }
  }
  expect(differences).toEqual([]);
});
