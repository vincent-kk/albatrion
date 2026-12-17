import { expect, it } from 'vitest';

import { SetValueOption } from '@/schema-form/core/surface';

import { startSceneRun } from '../../../../__tests__/boundary-scenes/fixtures/utils/startSceneRun';
import { step } from '../../../__tests__/step-reference/step';
import type { BlueprintSchema } from '../../../structures/blueprint';

it.each(['', '/rows/1'])(
  'creates the declared null ancestor of an injected child at %s',
  (parentPath) => {
    const row = {
      type: 'object',
      additionalProperties: false,
      properties: {
        source: {
          type: 'string',
          controls: {
            injectTo: (value: unknown) =>
              value === 'A'
                ? [
                    ['../box/child', 'X'],
                    ['../target', 'written alongside'],
                  ]
                : undefined,
          },
        },
        target: { type: 'string' },
        last: { type: 'string' },
        box: {
          type: 'object',
          nullable: true,
          properties: {
            child: { type: 'string' },
            filled: { type: 'string', default: 'default' },
          },
        },
      },
    } satisfies BlueprintSchema;
    const schema: BlueprintSchema = parentPath
      ? { type: 'object', properties: { rows: { type: 'array', items: row } } }
      : row;
    const initialRow = {
      source: 'idle',
      target: 'kept first',
      last: 'kept last',
      box: null,
    };
    const untouched = { source: 'idle', box: null };
    const initial = parentPath ? { rows: [untouched, initialRow] } : initialRow;
    const path = parentPath ? '/rows/1/source' : '/source';
    const loaded = step(schema, undefined, { kind: 'load', value: initial });
    const result = step(schema, loaded.state, { path, value: 'A' });
    const { root, reports, thrownErrors } = startSceneRun({ schema }, initial);
    root.find(path)?.setValue('A');
    const expected = {
      ...initialRow,
      source: 'A',
      target: 'written alongside',
      box: { child: 'X', filled: 'default' },
    };
    expect(result.readings.get('')?.output).toEqual(
      parentPath ? { rows: [untouched, expected] } : expected,
    );
    expect(root.outputValue).toEqual(result.readings.get('')?.output);
    expect(reports).toEqual([]);
    expect(thrownErrors).toEqual([]);
  },
);

it('gives no handle to a string or union child of a null host and creates the host for a write naming the child', () => {
  const schema = {
    type: 'object',
    properties: {
      o: {
        type: 'object',
        nullable: true,
        properties: {
          a: { type: 'string' },
          u: { type: ['string', 'number'] },
        },
      },
      z: { type: 'string' },
    },
  } satisfies BlueprintSchema;
  const initial = { o: null };
  const loaded = step(schema, undefined, { kind: 'load', value: initial });
  const merged = step(schema, loaded.state, {
    path: '',
    value: { o: { u: 5 } },
    merge: true,
  });
  const last = step(schema, merged.state, { path: '/z', value: 'z1' });
  const { root, thrownErrors } = startSceneRun({ schema }, initial);
  expect({
    a: root.find('/o/a'),
    u: root.find('/o/u'),
    live: [loaded.readings.get('/o/a')?.isLive, loaded.readings.get('/o/u')?.isLive],
  }).toEqual({ a: null, u: null, live: [false, false] });
  expect(root.outputValue).toEqual(loaded.readings.get('')?.output);
  root.setValue({ o: { u: 5 } }, SetValueOption.Merge);
  expect(root.outputValue).toEqual(merged.readings.get('')?.output);
  root.find('/z')?.setValue('z1');
  expect(root.outputValue).toEqual(last.readings.get('')?.output);
  expect(last.readings.get('')?.output).toEqual({ o: { u: 5 }, z: 'z1' });
  expect(thrownErrors).toEqual([]);
});
