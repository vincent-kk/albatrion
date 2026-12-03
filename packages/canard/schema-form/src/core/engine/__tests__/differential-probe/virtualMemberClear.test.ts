import { expect, it } from 'vitest';

import { readReferenceInactiveSources } from '../step-reference/readReferenceInactiveSources';
import { step } from '../step-reference/step';
import { applyAction } from './engine/applyAction';
import { createEngine } from './engine/createEngine';
import { runBoundary } from './engine/runBoundary';
import type { ProbeForm } from './types';

it.each([
  { isActive: true, isInjection: true, expected: 'a' },
  { isActive: true, isInjection: false, expected: undefined },
  { isActive: false, isInjection: true, expected: 'a' },
  { isActive: false, isInjection: false, expected: 'a' },
])(
  'applies a virtual member clear according to the write origin ($isActive, $isInjection)',
  ({ isActive, isInjection, expected }) => {
    const tuple = [undefined, 'w'];
    const form: ProbeForm = {
      name: 'virtual member clear',
      schema: {
        type: 'object',
        properties: {
          open: { type: 'boolean' },
          trigger: {
            type: 'boolean',
            controls: {
              injectTo: (value: unknown) =>
                value === true ? { '../group': tuple } : undefined,
            },
          },
          f0: { type: 'string', controls: { active: '../open' } },
          f1: { type: 'string' },
        },
        options: { virtual: { group: { fields: ['f0', 'f1'] } } },
      },
      data: { open: isActive, trigger: false, f0: 'a', f1: 'b' },
    };
    const load = { kind: 'load', value: form.data } as const;
    const action = isInjection
      ? { path: '/trigger', value: true }
      : { path: '/group', value: tuple };
    const loaded = step(form.schema, undefined, load);
    const reference = step(form.schema, loaded.state, action);
    const referenceValue = isActive
      ? reference.readings.get('/f0')?.value
      : readReferenceInactiveSources(reference.readings).get('/f0');
    expect(referenceValue).toBe(expected);
    expect(reference.readings.get('/f1')?.value).toBe('w');

    const engine = createEngine(form);
    expect(runBoundary(engine, load, true, undefined).exit).toStrictEqual({
      threw: false,
    });
    applyAction(engine.root, action);
    const actual = isActive
      ? engine.root.find('/f0')?.value
      : engine.root.inactiveValues.find(({ path }) => path === '/f0')?.value;
    expect(actual).toBe(referenceValue);
    expect(engine.root.find('/f1')?.value).toBe('w');
  },
);
