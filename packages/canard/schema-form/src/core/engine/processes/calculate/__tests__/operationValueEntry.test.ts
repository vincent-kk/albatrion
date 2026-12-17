import { expect, it, vi } from 'vitest';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { FieldNodeWriteKind, WriteOption } from '../../../foundations/types/value';
import { dispatchMount, dispatchSetValue } from '../../dispatch';
import { settleFieldNodeValue } from '../processes/translate';
import { readFormState } from './fixtures/readFormState';

it('passes the local value to an updater and drops an equal published write', () => {
  const handler = vi.fn(() => ({}));
  const { root } = createDispatchTree({
    type: 'object',
    properties: {
      value: {
        type: 'string',
        options: { omitEmpty: true },
        controls: { injectTo: handler },
      },
    },
  });
  dispatchMount(root, { value: 'initial' });
  const value = root.__childrenByName__?.value;
  if (!value) throw Error('Expected a live value record');
  dispatchSetValue(value, '');
  const update = vi.fn((_previous: unknown) => 'shown');
  dispatchSetValue(value, update);
  expect(update).toHaveBeenCalledExactlyOnceWith('');
  expect(root.__outputValue__).toStrictEqual({ value: 'shown' });
  const previous = readFormState(root);
  handler.mockClear();
  dispatchSetValue(value, 'shown');
  expect(handler).not.toHaveBeenCalled();
  expect(readFormState(root)).toStrictEqual(previous);
});

it('publishes an effective handler write below a null container', () => {
  const { root } = createDispatchTree({
    type: 'object',
    properties: {
      signal: {
        type: 'integer',
        controls: {
          injectTo: (value: unknown) =>
            value === 1 ? { '/group/value': 'written' } : {},
        },
      },
      group: {
        type: ['object', 'null'],
        properties: {
          value: { type: 'string' },
          sibling: { type: 'integer', default: 8 },
        },
      },
    },
  });
  dispatchMount(root, { signal: 0, group: null });
  const signal = root.__childrenByName__?.signal;
  if (!signal) throw Error('Expected a live signal');
  dispatchSetValue(signal, 1);
  expect(root.__outputValue__).toStrictEqual({
    signal: 1,
    group: { value: 'written', sibling: 8 },
  });
  expect(
    root.__childrenByName__?.group?.__childrenByName__?.value?.__outputValue__,
  ).toBe('written');
});

it('handler public writes are refused on the public value entry', () => {
  let write: (() => void) | undefined;
  const report = vi.fn();
  const { root } = createDispatchTree(
    {
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        source: {
          type: 'string',
          controls: {
            injectTo: (value: unknown) => {
              if (value !== 'start') return;
              write?.();
              return { '/result': 'refused' };
            },
          },
        },
        result: { type: 'string' },
      },
    },
    undefined,
    undefined,
    { hasConsumer: () => true, report },
  );
  dispatchMount(root, {});
  const flag = root.__childrenByName__?.flag;
  const source = root.__childrenByName__?.source;
  if (!flag || !source) throw Error('Expected both caller records');
  write = () => dispatchSetValue(flag, true);
  report.mockClear();
  dispatchSetValue(source, 'start');
  expect(root.__outputValue__).toStrictEqual({ source: 'start' });
  expect(report).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      level: 'warning',
      path: '/flag',
      origin: 'write',
      schemaPath: '#/properties/source/controls/injectTo',
    }),
  );
});

it('allocates the form with the runtime context current at a first value write', () => {
  const { root } = createTestTree({
    type: 'object',
    properties: {
      flag: {
        type: 'boolean',
        controls: { readOnly: '@.locked === true' },
      },
    },
  });
  const assigned = { locked: true };
  root.runtime.context = assigned;
  settleFieldNodeValue(
    root,
    { flag: true },
    WriteOption.Overwrite,
    FieldNodeWriteKind.CallerReplace,
  );
  expect(root.runtime.context).toBe(assigned);
  expect(root.__childrenByName__?.flag?.isReadOnly).toBe(true);
});
