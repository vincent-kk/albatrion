import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';
import { ValidationMode } from '../foundations/types/state';
import { WriteOption } from '../foundations/types/value';

/** The closure order determines whether a whole write sees y as live or retained. */
type Root = ReturnType<typeof nodeFromJSONSchema>;

const jsonSchema: AuthoredSchema = {
  type: 'object',
  properties: {
    on: { type: 'boolean' },
    o: {
      type: 'object',
      properties: {
        x: { type: 'string' },
        y: {
          type: 'string',
          controls: { active: '/on === true' },
        },
      },
    },
  },
};

const observe = (write: (root: Root) => void) => {
  const root = nodeFromJSONSchema({
    jsonSchema,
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

it('an ancestor whole write above the exit does not name y', () => {
  for (const [payload, whole] of PAYLOADS)
    for (const [form, write] of FORMS) {
      const closesFirst =
        form === 'batch, gate first' || form === 'nested batch';
      // A write of undefined clears the object with everything below it; a written object leaves a hidden field alone.
      const finalY =
        whole !== undefined && (closesFirst || form.startsWith('one Merge'))
          ? 'y0'
          : undefined;
      expect(observe(write(whole)), `${payload}, ${form}`).toEqual({
        o: whole === undefined ? undefined : { x: 'x1' },
        retained: finalY === undefined ? {} : { '/o/y': finalY },
      });
    }
});

it('a whole write after the gate closes preserves the omitted retained value', () => {
  for (const [payload, whole] of PAYLOADS)
    expect(
      observe((root) => {
        close(root);
        root.find('/o')!.setValue(whole);
      }).retained,
      payload,
    ).toEqual(whole === undefined ? {} : { '/o/y': 'y0' });
});

it('gives a whole write naming the leaving child to the field only while the field is live', () => {
  const whole = { x: 'x1', y: 'caller' };
  for (const [form, write] of FORMS) {
    const closesFirst = form === 'batch, gate first' || form === 'nested batch';
    expect(observe(write(whole)), form).toEqual(
      closesFirst
        ? // The name is an undeclared key once the field is hidden.
          { o: { x: 'x1', y: 'caller' }, retained: { '/o/y': 'y0' } }
        : { o: { x: 'x1' }, retained: { '/o/y': 'caller' } },
    );
  }
  const valueFirst = observe((root) => {
    root.find('/o')!.setValue(whole);
    close(root);
  });
  expect(valueFirst.retained).toEqual({ '/o/y': 'caller' });
  expect(
    observe((root) => {
      close(root);
      root.find('/o')!.setValue(whole);
    }).retained,
  ).toEqual({ '/o/y': 'y0' });
});
