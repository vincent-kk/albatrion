import { expect, it } from 'vitest';

import { mountFieldNode } from '@/schema-form/core/surface';
import { FormErrorCode } from '@/schema-form/errors';

import { applyAction } from '../../differential-probe/engine/applyAction';
import { createEngine } from '../../differential-probe/engine/createEngine';
import { compareStrategyHistory } from './fixtures/strategy/compareStrategyHistory';
import { replayReferenceStrategy } from './fixtures/strategy/replayReferenceStrategy';
import { flag } from './fixtures/strategy/strategySchemas';
import type { StrategyHistory } from './fixtures/strategy/types';

/** A terminal object whose own gate can keep its slot from ever becoming live. */
const gatedObject = {
  type: 'object',
  properties: { x: { type: 'string' } },
  controls: { active: '../show' },
} as const;

/** The field admits a whole object whenever it becomes live. */
const gatedTerminal = { ...gatedObject, options: { terminal: true } } as const;

/** Compare every history boundary independently of the migration ledger. */
function expectEqualHistory(form: StrategyHistory): void {
  expect(compareStrategyHistory(form)).toEqual({
    referenceCount: form.boundaries,
    comparedCount: form.boundaries,
    differences: [],
  });
}

it.each(['constant', 'terminal overlay', 'branch veto'] as const)(
  'stores a parent write at an inactive container with %s strategy evidence',
  (variant) => {
    const isConstant = variant === 'constant';
    const p =
      variant === 'terminal overlay'
        ? {
            ...gatedObject,
            allOf: [
              {
                controls: { active: '../alternate' },
                options: { terminal: true },
              },
            ],
          }
        : variant === 'branch veto'
          ? {
              ...gatedTerminal,
              allOf: [
                {
                  controls: { active: '../alternate' },
                  options: { terminal: false },
                },
              ],
            }
          : gatedTerminal;
    const form: StrategyHistory = {
      name: 'inactive parent write with ' + variant,
      schema: {
        type: 'object',
        properties: { show: flag, alternate: flag, p },
      },
      data: { show: false, alternate: false },
      operations: [
        { path: '', value: { show: false, alternate: false, p: { x: 'a' } } },
        { path: '/show', value: true },
      ],
      boundaries: 3,
    };
    const { root } = createEngine(form);
    mountFieldNode(root, undefined, undefined, { deferValidation: true });
    const [, { final: hidden }, { final: revealed }] =
      replayReferenceStrategy(form);
    const path = isConstant ? '/p' : '/p/x';
    const value = isConstant ? { x: 'a' } : 'a';
    applyAction(root, {
      path: '',
      value: { show: false, alternate: false, p: { x: 'a' } },
    });
    expect.soft(root.inactiveValues).toEqual([{ path, value }]);
    expect
      .soft(hidden.readings.get(path))
      .toMatchObject({ isLive: false, keptSource: value });
    applyAction(root, { path: '/show', value: true });
    expect(root.find('/p')?.value).toEqual({ x: 'a' });
    expect(revealed.readings.get('/p')?.value).toEqual({ x: 'a' });
    expectEqualHistory(form);
  },
);

it('retains the whole payload when a departed field gains a branch veto', () => {
  const form: StrategyHistory = {
    name: 'kept opaque payload with a hidden branch veto',
    schema: {
      type: 'object',
      properties: {
        asNull: flag,
        veto: flag,
        parent: {
          type: ['object', 'null'],
          allOf: [{ controls: { active: '../asNull' }, type: 'null' }],
          properties: {
            p: {
              type: 'object',
              options: { terminal: true },
              properties: { x: { type: 'string' } },
              allOf: [
                {
                  controls: { active: '../../veto' },
                  options: { terminal: false },
                },
              ],
            },
          },
        },
      },
    },
    data: { asNull: false, veto: false, parent: { p: { x: 'a' } } },
    operations: [
      { path: '/asNull', value: true },
      { path: '/veto', value: true },
    ],
    boundaries: 3,
  };
  const { root } = createEngine(form);
  mountFieldNode(root, undefined, undefined, { deferValidation: true });
  applyAction(root, { path: '/asNull', value: true });
  applyAction(root, { path: '/veto', value: true });
  const [{ final: before }, , { final: after }] = replayReferenceStrategy(form);
  expect(before.readings.get('/parent/p')?.strategy).toBe('terminal');
  expect
    .soft(root.inactiveValues)
    .toContainEqual({ path: '/parent/p', value: { x: 'a' } });
  expect.soft(after.readings.get('/parent/p')).toMatchObject({
    isLive: false,
    keptStrategy: 'terminal',
    keptSource: { x: 'a' },
  });
  expect(after.readings.has('/parent/p/x')).toBe(false);
  expectEqualHistory(form);
});

it.each([false, true])(
  'refuses writes below a declaration-terminal address (live: %s)',
  (show) => {
    const caller = { path: '/p/x', value: 'caller' };
    const patch = { path: '', value: { p: { x: 'a' } }, merge: true } as const;
    const trigger = { path: '/trigger', value: 1 };
    const form: StrategyHistory = {
      name: 'path writes below a constant terminal, live ' + show,
      schema: {
        type: 'object',
        properties: {
          show: flag,
          p: gatedTerminal,
          trigger: {
            type: 'number',
            controls: {
              injectTo: (value: unknown) =>
                value === 1 ? { '/p/x': 'handler' } : {},
            },
          },
        },
      },
      data: { show, p: { x: 'a' }, trigger: 0 },
      operations: [patch, trigger],
      boundaries: 3,
    };
    const { root } = createEngine(form);
    mountFieldNode(root, undefined, undefined, { deferValidation: true });
    const before = root.outputValue;
    const inactive = root.inactiveValues;
    expect(() => applyAction(root, caller)).toThrow('No live field at /p/x');
    expect(root.outputValue).toBe(before);
    expect(root.inactiveValues).toBe(inactive);
    applyAction(root, patch);
    expect(root.outputValue).toBe(before);
    expect(root.inactiveValues).toBe(inactive);
    expect
      .soft(() => applyAction(root, trigger))
      .toThrow(
        expect.objectContaining({ code: FormErrorCode.InjectTargetMissing }),
      );
    expect(root.find('/p/x')).toBeNull();
    expectEqualHistory(form);
  },
);

it('merges a never-live terminal object against its kept payload', () => {
  const patch = { path: '', value: { p: { j: 2 } }, merge: true } as const;
  const form: StrategyHistory = {
    name: 'inactive terminal merge keeps unnamed keys',
    schema: {
      type: 'object',
      properties: { show: flag, p: gatedTerminal },
    },
    data: { show: false, p: { k: 1 } },
    operations: [patch],
    boundaries: 2,
  };
  const { root } = createEngine(form);
  mountFieldNode(root, undefined, undefined, { deferValidation: true });
  applyAction(root, patch);
  const [, { final }] = replayReferenceStrategy(form);
  expect
    .soft(root.inactiveValues)
    .toEqual([{ path: '/p', value: { j: 2, k: 1 } }]);
  expect.soft(final.readings.get('/p')).toMatchObject({
    isLive: false,
    keptStrategy: 'terminal',
    keptSource: { j: 2, k: 1 },
  });
  expectEqualHistory(form);
});

it.each([
  [
    'a declaration-only overlay',
    {
      properties: {
        show: flag,
        p: {
          ...gatedTerminal,
          oneOf: [{ type: 'object', options: { terminal: false } }],
        },
      },
    },
  ],
  [
    'a sole disjunctive shape',
    {
      properties: { show: flag },
      oneOf: [{ type: 'object', properties: { p: gatedTerminal } }],
    },
  ],
] as const)('proves a constant terminal with %s', (variant, shape) => {
  const form: StrategyHistory = {
    name: 'constant terminal with ' + variant,
    schema: { type: 'object', ...shape },
    data: { show: false, p: { x: 'a' } },
    operations: [{ path: '/show', value: true }],
    boundaries: 2,
  };
  const { root } = createEngine(form);
  mountFieldNode(root, undefined, undefined, { deferValidation: true });
  expect.soft(root.inactiveValues).toEqual([{ path: '/p', value: { x: 'a' } }]);
  expectEqualHistory(form);
});
