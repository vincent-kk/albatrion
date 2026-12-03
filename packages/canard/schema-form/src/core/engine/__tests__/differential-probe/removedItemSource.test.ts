import { expect, it } from 'vitest';

import { readReferenceInactiveSources } from '../step-reference/readReferenceInactiveSources';
import { step } from '../step-reference/step';
import { applyAction } from './engine/applyAction';
import { createEngine } from './engine/createEngine';
import { runBoundary } from './engine/runBoundary';
import type { ProbeForm } from './types';

it.each([
  {
    phaseZero: { z: 'phase0' },
    startsInactive: false,
    initial: ['initial'],
    next: ['y'],
    expected: [undefined],
  },
  {
    phaseZero: { z: 'phase0', y: [] },
    startsInactive: false,
    initial: ['initial'],
    next: ['y'],
    expected: [undefined],
  },
  {
    phaseZero: { z: 'phase0' },
    startsInactive: false,
    initial: ['i0', 'i1'],
    next: ['y'],
    expected: [undefined],
  },
  {
    phaseZero: { z: 'phase0' },
    startsInactive: false,
    initial: ['i0'],
    next: ['a', 'b'],
    expected: [undefined, undefined],
  },
  {
    phaseZero: { z: 'phase0', y: [] },
    startsInactive: true,
    initial: ['initial'],
    next: ['y'],
    expected: [undefined],
  },
])(
  "restores no removed item's source into an item created and closed in one operation ($phaseZero, $initial, $next, $startsInactive)",
  ({ phaseZero, initial, next, expected, startsInactive }) => {
    const form: ProbeForm = {
      name: 'removed item source',
      schema: {
        type: 'object',
        properties: {
          start: {
            type: 'boolean',
            controls: {
              injectTo: (value: unknown) =>
                value === true
                  ? { '../o': phaseZero, '../first': true }
                  : undefined,
            },
          },
          first: {
            type: 'boolean',
            controls: {
              injectTo: (value: unknown) =>
                value === true
                  ? { '../o/y': next, '../second': true, '../itemsOpen': true }
                  : undefined,
            },
          },
          second: {
            type: 'boolean',
            controls: {
              injectTo: (value: unknown) =>
                value === true ? { '../open': false } : undefined,
            },
          },
          open: { type: 'boolean' },
          itemsOpen: { type: 'boolean' },
          o: {
            type: 'object',
            controls: { active: '../open' },
            properties: {
              y: {
                type: 'array',
                items: {
                  type: 'string',
                  ...(startsInactive && { controls: { active: '/itemsOpen' } }),
                },
              },
              z: { type: 'string' },
            },
          },
        },
      },
      data: {
        start: false,
        first: false,
        second: false,
        open: true,
        itemsOpen: !startsInactive,
        o: { y: initial },
      },
    };
    const load = { kind: 'load', value: form.data } as const;
    const action = { path: '/start', value: true };
    const loaded = step(form.schema, undefined, load);
    const reference = step(form.schema, loaded.state, action);
    const referenceValue = readReferenceInactiveSources(reference.readings).get(
      '/o/y',
    );
    expect(referenceValue).toStrictEqual(expected);

    const engine = createEngine(form);
    expect(runBoundary(engine, load, true, undefined).exit).toStrictEqual({
      threw: false,
    });
    applyAction(engine.root, action);
    const actual = engine.root.inactiveValues.find(
      ({ path }) => path === '/o/y',
    );
    expect(actual?.value).toStrictEqual(referenceValue);
  },
);
