import { expect, it } from 'vitest';

import { readReferenceInactiveSources } from '../step-reference/readReferenceInactiveSources';
import { step } from '../step-reference/step';
import { applyAction } from './engine/applyAction';
import { createEngine } from './engine/createEngine';
import { runBoundary } from './engine/runBoundary';
import type { Action, ProbeForm } from './types';

it.each([
  { closeParent: true, oneHandler: false, nested: false },
  { closeParent: false, oneHandler: false, nested: false },
  { closeParent: true, oneHandler: true, nested: false },
  { closeParent: true, oneHandler: false, nested: true },
])(
  "a later whole ancestor write restores an inactive descendant's pre-step source ($closeParent, $oneHandler, $nested)",
  ({ closeParent, oneHandler, nested }) => {
    const yPath = nested ? '/outer/inner/y' : '/outer/y';
    const y = {
      type: 'string',
      ...(!closeParent && { controls: { active: '../../open' } }),
    };
    const form: ProbeForm = {
      name: 'overlapping reaction writes',
      schema: {
        type: 'object',
        properties: {
          open: { type: 'boolean' },
          low: {
            type: 'boolean',
            controls: {
              injectTo: (value: unknown) =>
                value === true
                  ? {
                      ['..' + yPath]: 'low',
                      ...(oneHandler && { '../outer': { z: 'hz' } }),
                    }
                  : undefined,
            },
          },
          high: {
            type: 'boolean',
            controls: {
              injectTo: (value: unknown) =>
                value === true && !oneHandler
                  ? { '../outer': { z: 'hz' } }
                  : undefined,
            },
          },
          outer: {
            type: 'object',
            ...(closeParent && { controls: { active: '../open' } }),
            properties: {
              ...(nested
                ? { inner: { type: 'object', properties: { y } } }
                : { y }),
              z: { type: 'string' },
            },
          },
        },
      },
      data: {
        open: true,
        low: false,
        high: false,
        outer: { ...(nested ? { inner: { y: 'oy' } } : { y: 'oy' }), z: 'oz' },
      },
    };
    const load = { kind: 'load', value: form.data } as const;
    const action = {
      path: '',
      merge: true,
      value: { open: false, low: true, high: true },
    } satisfies Action;
    const loaded = step(form.schema, undefined, load);
    const reference = step(form.schema, loaded.state, action);
    const referenceValue = readReferenceInactiveSources(reference.readings).get(
      yPath,
    );
    expect(referenceValue).toBe('oy');

    const engine = createEngine(form);
    expect(runBoundary(engine, load, true, undefined).exit).toStrictEqual({
      threw: false,
    });
    applyAction(engine.root, action);
    const actual = engine.root.inactiveValues.find(
      ({ path }) => path === yPath,
    );
    expect(actual?.value).toBe(referenceValue);
  },
);
