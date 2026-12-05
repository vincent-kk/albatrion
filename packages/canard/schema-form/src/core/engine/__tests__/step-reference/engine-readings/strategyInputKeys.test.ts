import { expect, it, vi } from 'vitest';

import { mountFieldNode } from '@/schema-form/core/surface';

import { applyAction } from '../../differential-probe/engine/applyAction';
import { createEngine } from '../../differential-probe/engine/createEngine';
import { compareStrategyHistory } from './fixtures/strategy/compareStrategyHistory';
import { strategyPropertyOverlay } from './fixtures/strategy/strategyPropertyOverlay';
import { branch, flag, terminal } from './fixtures/strategy/strategySchemas';
import { strategySwitchSchema } from './fixtures/strategy/strategySwitchSchema';
import type { StrategyHistory } from './fixtures/strategy/types';

it.each([false, true])(
  'recognizes a non-enumerable child under a selected branch (array: %s)',
  (isArray) => {
    const value = Object.defineProperty({ y: 7 }, 'x', { value: 5 });
    const form: StrategyHistory = {
      name: isArray
        ? 'declared key in a branch array'
        : 'declared key in a branch object',
      schema: {
        type: 'object',
        properties: {
          open: flag,
          p: isArray
            ? { type: 'array', items: branch, options: { terminal: true } }
            : terminal,
        },
        allOf: [
          strategyPropertyOverlay('./open', { options: { terminal: false } }),
        ],
      },
      data: { open: true, p: isArray ? [{ x: 2 }] : { x: 2 } },
      operations: [{ path: '/p', value: isArray ? [value] : value }],
      boundaries: 2,
    };
    expect(compareStrategyHistory(form)).toEqual({
      referenceCount: form.boundaries,
      comparedCount: form.boundaries,
      differences: [],
    });
  },
);

it('copies a declared hidden key as enumerable in a selected terminal payload', () => {
  const ownKeys = vi.fn(Reflect.ownKeys);
  const value = new Proxy(
    Object.defineProperties(
      { w: 1 },
      {
        x: { value: 5 },
        z: { value: 9 },
      },
    ),
    { ownKeys },
  );
  const operation = { path: '/p', value };
  const form: StrategyHistory = {
    name: 'declared and unknown hidden keys in a terminal object',
    schema: strategySwitchSchema(branch),
    data: { close: true, p: { x: 2 } },
    operations: [operation],
    boundaries: 2,
  };
  const { root } = createEngine(form);
  mountFieldNode(root, undefined, undefined, { deferValidation: true });
  applyAction(root, operation);
  expect(ownKeys).toHaveBeenCalledOnce();
  const stored = root.find('/p')?.source;
  expect(Object.getOwnPropertyDescriptor(stored ?? {}, 'x')).toMatchObject({
    value: 5,
    enumerable: true,
  });
  expect(Object.getOwnPropertyDescriptor(stored ?? {}, 'z')).toBeUndefined();
  expect(stored).toEqual({ w: 1, x: 5 });
  expect(compareStrategyHistory(form)).toEqual({
    referenceCount: form.boundaries,
    comparedCount: form.boundaries,
    differences: [],
  });
});
