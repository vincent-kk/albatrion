import { expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { FormWarningCode, type FormErrorRecord } from '@/schema-form/errors';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';
import { ValidationMode } from '../foundations/types/state';
import { WriteOption } from '../foundations/types/value';

type Root = ReturnType<typeof nodeFromJSONSchema>;
type Target = 'own path' | 'parent object' | 'virtual group';
type Neighbor =
  | 'second revival'
  | 'higher rank'
  | 'nested address'
  | 'caller'
  | 'subtree reset'
  | 'live overwrite';

/** A source writes a fixed value when given a nonempty input. */
const inject = (target: string, value: unknown) => ({
  type: 'string' as const,
  controls: {
    inject: (source: unknown) => (source ? { [target]: value } : {}),
  },
});

/** The first gate closes in caller compute, then two separate reactions reopen and close it. */
const createSchema = (
  target: Target,
  neighbor?: Neighbor,
  extraProperties?: Record<string, AuthoredSchema>,
): AuthoredSchema => {
  const nested = neighbor === 'nested address';
  const address = nested ? '/o/n/y' : '/o/y';
  const object = nested ? { n: { y: 'new' } } : { y: 'new' };
  const leaf: AuthoredSchema = { type: 'string' };
  return {
    type: 'object',
    options: { virtual: { group: { fields: ['o'] } } },
    properties: {
      on: { type: 'boolean' },
      src:
        target === 'own path'
          ? inject('..' + address, 'new')
          : target === 'parent object'
            ? inject('../o', object)
            : inject('../group', [object]),
      o: {
        type: 'object',
        controls: { active: '/on === true' },
        properties: {
          ...(nested
            ? { n: { type: 'object' as const, properties: { y: leaf } } }
            : { y: leaf }),
          ...extraProperties,
        },
      },
      reopen: inject('../on', true),
      closeAgain: {
        type: 'string',
        controls: {
          derived: `${address} === "new" ? "closed" : /closeAgain`,
          inject: (value: unknown) =>
            value === 'closed'
              ? {
                  '../on': false,
                  ...(neighbor === 'live overwrite'
                    ? { '../o/y': 'latest' }
                    : {}),
                }
              : {},
        },
      },
      ...(neighbor === 'second revival' || neighbor === 'higher rank'
        ? {
            openAgain: {
              type: 'string',
              controls: {
                derived:
                  '/closeAgain === "closed" && /on === false ? "opened" : /openAgain',
                inject: (value: unknown) =>
                  value === 'opened' ? { '../on': true } : {},
              },
            },
          }
        : {}),
      ...(neighbor === 'higher rank'
        ? {
            late: {
              type: 'string',
              controls: {
                derived:
                  '/closeAgain === "closed" && /on === false ? "late" : /late',
                inject: (value: unknown) =>
                  value === 'late' ? { '../o/y': 'later' } : {},
              },
            },
          }
        : {}),
    },
  };
};

const CALLER_VALUES = { on: false, src: 's', reopen: 'r' };

/** Write the same caller values through the individual fields of the batch. */
const writeFields = (root: Root) => {
  for (const [key, value] of Object.entries(CALLER_VALUES))
    root.find('/' + key)!.setValue(value);
};

const FORMS = [
  [
    'one Merge',
    (root: Root) => root.setValue(CALLER_VALUES, WriteOption.Merge),
  ],
  ['batch', (root: Root) => root.batch(() => writeFields(root))],
  [
    'nested batch',
    (root: Root) => root.batch(() => root.batch(() => writeFields(root))),
  ],
] as const;

/** Observe the retained write, the gate, and any settlement diagnostics. */
const observe = (
  target: Target,
  write: (root: Root) => void,
  neighbor?: Neighbor,
) => {
  const report = vi.fn<(record: FormErrorRecord) => void>();
  const root = nodeFromJSONSchema({
    jsonSchema: createSchema(target, neighbor),
    defaultValue: {
      on: true,
      o: neighbor === 'nested address' ? { n: { y: 'y0' } } : { y: 'y0' },
    },
    validationMode: ValidationMode.None,
    errorReporter: { hasConsumer: () => true, report },
  });
  write(root);
  return {
    on: root.find('/on')!.value,
    o: root.find('/o')?.value,
    closeAgain: root.find('/closeAgain')!.value,
    retained: Object.fromEntries(
      root.inactiveValues.map(({ path, value }) => [path, value]),
    ),
    diagnostics: report.mock.calls.map(([record]) => record.code),
  };
};

it('retains the revived declarative value on the second exit', () => {
  for (const [form, write] of FORMS)
    for (const target of [
      'own path',
      'parent object',
      'virtual group',
    ] as const)
      expect.soft(observe(target, write), `${form}, ${target}`).toEqual({
        on: false,
        o: undefined,
        closeAgain: 'closed',
        retained: { '/o/y': 'new' },
        diagnostics: [],
      });
});

it.each([
  ['second revival', true, { y: 'new' }, {}],
  ['higher rank', true, { y: 'later' }, {}],
  ['nested address', false, undefined, { '/o/n/y': 'new' }],
  ['caller', false, undefined, { '/o/y': 'new' }],
  ['subtree reset', false, undefined, { '/o/y': 'new' }],
  ['live overwrite', false, undefined, { '/o/y': 'latest' }],
] as const)(
  'observes the revived write when exercising %s',
  (neighbor, on, o, retained) => {
    const combined =
      neighbor === 'caller'
        ? { ...CALLER_VALUES, o: { y: 'caller' } }
        : CALLER_VALUES;
    const merge = (root: Root) => root.setValue(combined, WriteOption.Merge);
    const batch = (root: Root) =>
      root.batch(() => {
        const object = root.find('/o')!;
        const leaf = root.find('/o/y');
        writeFields(root);
        if (neighbor === 'caller') leaf!.setValue('caller');
        if (neighbor === 'subtree reset') object.resetSubtree();
      });
    const expected = observe('own path', merge, neighbor);
    expect(expected).toEqual({
      on,
      o,
      closeAgain: 'closed',
      retained,
      diagnostics: [],
    });
    const batchRetained =
      neighbor === 'caller' || neighbor === 'live overwrite'
        ? { '/o/y': 'new' }
        : retained;
    const batchExpected = {
      ...expected,
      retained: batchRetained,
      diagnostics:
        neighbor === 'subtree reset' || neighbor === 'caller'
          ? [FormWarningCode.DetachedNodeWrite]
          : [],
    };
    for (const target of [
      'own path',
      'parent object',
      'virtual group',
    ] as const) {
      expect
        .soft(observe(target, merge, neighbor), `one Merge, ${target}`)
        .toEqual(expected);
      expect
        .soft(observe(target, batch, neighbor), `batch, ${target}`)
        .toEqual(batchExpected);
      expect
        .soft(
          observe(target, (root) => root.batch(() => batch(root)), neighbor),
          `nested batch, ${target}`,
        )
        .toEqual(batchExpected);
    }
  },
);

it.each(['leaf', 'container'] as const)(
  'withdraws an unnamed %s default filled during revival (SETTLE-005)',
  (kind) => {
    for (const target of [
      'own path',
      'parent object',
      'virtual group',
    ] as const)
      for (const [form, write] of FORMS) {
        const controls = { active: '/on === true && /src === "s"' };
        const z: AuthoredSchema =
          kind === 'container'
            ? {
                type: 'object',
                default: { x: 'D' },
                controls,
                properties: { x: { type: 'string' } },
              }
            : { type: 'string', default: 'D', controls };
        const root = nodeFromJSONSchema({
          jsonSchema: createSchema(target, undefined, { z }),
          defaultValue: { on: true, o: { y: 'y0' } },
          validationMode: ValidationMode.None,
        });
        write(root);
        expect(root.inactiveValues, `${target}, ${form}`).toEqual([
          { path: '/o/y', value: 'new' },
        ]);
      }
  },
);

it('rolls back unlatched automatic writes when the cycle exhausts the budget (SETTLE-011)', () => {
  for (const target of [
    'own path',
    'parent object',
    'virtual group',
  ] as const)
    for (const [form, write] of FORMS) {
      const schema = createSchema(target);
      schema.properties!.reopen!.controls!.derived = '/on === false ? "r" : ""';
      schema.properties!.closeAgain!.controls!.derived =
        '/o/y === "new" ? "closed" : ""';
      const report = vi.fn();
      const root = nodeFromJSONSchema({
        jsonSchema: schema,
        defaultValue: { on: true, o: { y: 'y0' } },
        validationMode: ValidationMode.None,
        errorReporter: { hasConsumer: () => true, report },
      });
      const message = `${target}, ${form}`;
      let thrown: unknown;
      try {
        write(root);
      } catch (error) {
        thrown = error;
      }
      expect(
        [thrown, ...report.mock.calls.flat()].map(String).join(' '),
        message,
      ).toMatch(/budget|derive/i);
      expect(root.inactiveValues, message).toEqual(
        form === 'one Merge' ? [{ path: '/o/y', value: 'y0' }] : [],
      );
      expect(root.find('/on')!.value, message).toBe(form !== 'one Merge');
    }
});
