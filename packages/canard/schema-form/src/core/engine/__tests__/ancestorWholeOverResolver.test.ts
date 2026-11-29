import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import type { AuthoredSchema } from '../types/jsonSchema';
import { ValidationMode } from '../types/state';
import { WriteOption } from '../types/value';

/** The closure order determines whether a whole write sees y as live or retained. */
type Root = ReturnType<typeof nodeFromJSONSchema>;
type Policy = 'default' | 'unsetOnInactive' | 'inactiveValue';

const createSchema = (policy: Policy): AuthoredSchema => ({
  type: 'object',
  properties: {
    on: { type: 'boolean' },
    o: {
      type: 'object',
      properties: {
        x: { type: 'string' },
        y: {
          type: 'string',
          controls: {
            active: '/on === true',
            ...(policy === 'unsetOnInactive'
              ? { unsetOnInactive: true }
              : policy === 'inactiveValue'
                ? { inactiveValue: 'resolved' }
                : {}),
          },
        },
      },
    },
  },
});

const observe = (policy: Policy, write: (root: Root) => void) => {
  const root = nodeFromJSONSchema({
    jsonSchema: createSchema(policy),
    defaultValue: { on: true, o: { x: 'x0', y: 'y0' } },
    validationMode: ValidationMode.None,
  });
  write(root);
  return {
    o: root.find('/o')?.value,
    retained: Object.fromEntries(
      root.inactiveValues.map(({ path, value }) => [path, value]),
    ),
  };
};

const PAYLOADS = [
  ['undefined', undefined],
  ['an object omitting y', { x: 'x1' }],
] as const;

const close = (root: Root) => root.find('/on')!.setValue(false);

/** The grouped forms of one gate close and one whole write of /o. */
const FORMS = [
  [
    'batch, gate first',
    (whole: unknown) => (root: Root) =>
      root.batch(() => {
        close(root);
        root.find('/o')!.setValue(whole);
      }),
  ],
  [
    'batch, whole first',
    (whole: unknown) => (root: Root) =>
      root.batch(() => {
        root.find('/o')!.setValue(whole);
        close(root);
      }),
  ],
  [
    'nested batch',
    (whole: unknown) => (root: Root) =>
      root.batch(() =>
        root.batch(() => {
          close(root);
          root.find('/o')!.setValue(whole);
        }),
      ),
  ],
  [
    'nested batch, whole first',
    (whole: unknown) => (root: Root) =>
      root.batch(() =>
        root.batch(() => {
          root.find('/o')!.setValue(whole);
          close(root);
        }),
      ),
  ],
  [
    'one Merge, whole first',
    (whole: unknown) => (root: Root) =>
      root.setValue({ o: whole, on: false }, WriteOption.Merge),
  ],
  [
    'one Merge',
    (whole: unknown) => (root: Root) =>
      root.setValue({ on: false, o: whole }, WriteOption.Merge),
  ],
] as const;

/** The retained y the exit policy leaves for the final caller state. */
const expectedRetained = (
  policy: Policy,
  finalY: string | undefined,
): Record<string, unknown> =>
  policy === 'inactiveValue'
    ? { '/o/y': 'resolved' }
    : policy === 'default' && finalY !== undefined
      ? { '/o/y': finalY }
      : {};

it.each(['default', 'unsetOnInactive', 'inactiveValue'] as const)(
  'an ancestor whole write above the exit does not name y under the %s policy',
  (policy) => {
    for (const [payload, whole] of PAYLOADS)
      for (const [form, write] of FORMS) {
        const closesFirst = form === 'batch, gate first' || form === 'nested batch';
        const finalY =
          closesFirst || (form.startsWith('one Merge') && whole !== undefined)
            ? 'y0'
            : undefined;
        expect(observe(policy, write(whole)), `${payload}, ${form}`).toEqual({
          o: whole === undefined ? {} : { x: 'x1' },
          retained: expectedRetained(policy, finalY),
        });
      }
  },
);

it('a whole write after the gate closes preserves the omitted resolved value', () => {
  for (const [payload, whole] of PAYLOADS)
    expect(
      observe('inactiveValue', (root) => {
        close(root);
        root.find('/o')!.setValue(whole);
      }).retained,
      payload,
    ).toEqual({ '/o/y': 'resolved' });
});

it.each([
  ['default', { '/o/y': 'caller' }],
  ['unsetOnInactive', {}],
  ['inactiveValue', { '/o/y': 'caller' }],
] as const)(
  'applies %s once to a whole write naming the leaving child (VALUE-043 and WRITE-031)',
  (policy, retained) => {
    const whole = { x: 'x1', y: 'caller' };
    for (const [form, write] of FORMS) {
      const closesFirst = form === 'batch, gate first' || form === 'nested batch';
      const retainsCaller = { '/o/y': 'caller' };
      const expected = closesFirst
        ? retainsCaller
        : policy === 'inactiveValue' && !form.startsWith('one Merge')
          ? { '/o/y': 'resolved' }
          : retained;
      expect(observe(policy, write(whole)), form).toEqual({
        o: { x: 'x1' },
        retained: expected,
      });
    }
    const valueFirst = observe(policy, (root) => {
      root.find('/o')!.setValue(whole);
      close(root);
    });
    expect(valueFirst.retained).toEqual(
      policy === 'inactiveValue' ? { '/o/y': 'resolved' } : retained,
    );
    expect(
      observe(policy, (root) => {
        close(root);
        root.find('/o')!.setValue(whole);
      }).retained,
    ).toEqual({ '/o/y': 'caller' });
  },
);
