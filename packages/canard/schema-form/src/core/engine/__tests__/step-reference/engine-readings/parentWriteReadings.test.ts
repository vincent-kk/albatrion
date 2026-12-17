import { expect, it } from 'vitest';

import { mountFieldNode } from '@/schema-form/core/surface';

import { applyAction } from '../../differential-probe/engine/applyAction';
import { createEngine } from '../../differential-probe/engine/createEngine';
import type { Action } from '../../differential-probe/types';
import type { Schema } from '../types';
import { replayReferenceStrategy } from './fixtures/strategy/replayReferenceStrategy';

/** Write variants expose the object passed to the functional updater. */
const modes = ['overwrite', 'updater', 'merge'] as const;

it.each(modes)('writes live unread sources and extra keys with %s', (mode) => {
  const updaterInputs: unknown[] = [];
  const schema = {
    type: 'object',
    properties: { n: { type: 'number' }, s: { type: 'string' } },
  } satisfies Schema;
  const data = { n: 'bad', s: 'a', extra: 6 };
  const action: Action =
    mode === 'updater'
      ? {
          kind: 'update',
          path: '',
          update: (value) => {
            updaterInputs.push(value);
            return { ...(typeof value === 'object' ? value : {}), s: 'b' };
          },
        }
      : {
          path: '',
          value: { s: 'b' },
          ...(mode === 'merge' && { merge: true as const }),
        };
  const form = {
    name: mode,
    schema,
    data,
    operations: [action],
    boundaries: 2,
  };
  const { root } = createEngine(form);
  const [, { final }] = replayReferenceStrategy(form);
  mountFieldNode(root, undefined, undefined, { deferValidation: true });
  expect(root.value).toEqual({ s: 'a', extra: 6 });
  expect(root.outputValue).toEqual({ s: 'a', extra: 6 });
  applyAction(root, action);

  const output = mode === 'overwrite' ? { s: 'b' } : { s: 'b', extra: 6 };
  const source = mode === 'merge' ? 'bad' : undefined;
  expect(root.outputValue).toEqual(output);
  expect(final.readings.get('')?.output).toEqual(output);
  expect(root.find('/n')?.source).toBe(source);
  expect(final.readings.get('/n')?.keptSource).toBe(source);
  expect(root.find('/n')?.isMisfit).toBe(mode === 'merge');
  expect(final.readings.get('/n')?.isMisfit === true).toBe(mode === 'merge');
  expect(updaterInputs).toEqual(
    mode === 'updater'
      ? [
          { s: 'a', extra: 6 },
          { s: 'a', extra: 6 },
        ]
      : [],
  );
});

it.each([false, true])(
  'keeps inactive child data through parent writes (discriminator: %s)',
  (discriminator) => {
    const kind = { type: 'string' } as const;
    const x = { type: 'string' } as const;
    const n = { type: 'number' } as const;
    const schema: Schema = discriminator
      ? {
          type: 'object',
          properties: { kind, n },
          controls: { discriminator: 'kind' },
          oneOf: [
            { properties: { kind: { ...kind, const: 'show' }, x } },
            { properties: { kind: { ...kind, const: 'hide' } } },
          ],
        }
      : {
          type: 'object',
          properties: {
            kind,
            n,
            x: { ...x, controls: { active: '../kind === "show"' } },
          },
        };
    for (const mode of modes) {
      const updaterInputs: unknown[] = [];
      const action: Action =
        mode === 'updater'
          ? {
              kind: 'update',
              path: '',
              update: (value) => {
                updaterInputs.push(value);
                return { ...(typeof value === 'object' ? value : {}), n: 2 };
              },
            }
          : {
              path: '',
              value: { kind: 'hide', n: 2 },
              ...(mode === 'merge' && { merge: true as const }),
            };
      const data = { kind: 'show', x: 'kept', n: 1 };
      const operations = [
        { path: '/kind', value: 'hide' },
        action,
        { path: '/kind', value: 'show' },
      ];
      const form = { name: mode, schema, data, operations, boundaries: 4 };
      const { root } = createEngine(form);
      const [, , { final: hidden }, { final: shown }] =
        replayReferenceStrategy(form);
      mountFieldNode(root, undefined, undefined, { deferValidation: true });
      applyAction(root, operations[0]);
      applyAction(root, action);
      expect(root.inactiveValues).toEqual([{ path: '/x', value: 'kept' }]);
      expect(hidden.readings.get('/x')?.keptSource).toBe('kept');
      expect(hidden.readings.get('/x')?.isLive).toBe(false);
      expect(updaterInputs).toEqual(
        mode === 'updater'
          ? [
              { kind: 'hide', n: 1 },
              { kind: 'hide', n: 1 },
            ]
          : [],
      );
      applyAction(root, operations[2]);
      expect(root.outputValue).toEqual({ kind: 'show', n: 2, x: 'kept' });
      expect(shown.readings.get('')?.output).toEqual(root.outputValue);
    }
  },
);
