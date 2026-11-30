import { expect, it } from 'vitest';

import { catalogue } from '../../../__tests__/step-reference/scene-comparison/catalogue';
import { classifyScene } from '../../../__tests__/step-reference/scene-comparison/classifyScene';
import { step } from '../../../__tests__/step-reference/step';
import type { Schema } from '../../../__tests__/step-reference/types';
import { blueprint } from '../../../blueprint';
import { operationInput } from '../../__tests__/fixtures/operationInput';
import { operation as settle } from '../../operation/operation';
import { createSettlementState } from '../../operation/utils/state/createSettlementState';

it('passes a sibling default charge through the recursive shape it opens', () => {
  const entry = catalogue.find(
    ({ line }) => line === 'budget/recursive-default-expansion-exhausts-budget',
  );
  if (!entry || typeof entry.scene.schema === 'function')
    throw new Error('Expected the recursive default scene');

  const { schema, load } = entry.scene;
  const reference = classifyScene(entry, 'sequential').comparison.readings;
  const state = createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  const outcome = settle(state, operationInput({ kind: 'load', value: load }));
  expect(reference.budget).toBe('default');
  expect(outcome).toMatchObject({
    checkpoint: 'firstSolved',
    published: { output: { flag: 1 } },
    reports: [{ kind: 'budget', phase: reference.budget }],
  });
}, 480_000);

it('keeps an existing recursive shape across layers of distinct rules', () => {
  const properties = Object.fromEntries(
    Array.from({ length: 55 }, (_, index) => [
      'p' + index,
      {
        type: 'number',
        controls: {
          injectTo: (value: unknown) =>
            index < 54 && value === 1 ? { ['/p' + (index + 1)]: 1 } : undefined,
        },
      },
    ]),
  );
  const schema: Schema = {
    type: 'object',
    $defs: {
      link: {
        type: 'object',
        properties: {
          depth: { type: 'number' },
          next: {
            $ref: '#/$defs/link',
            controls: { active: '../depth > 0' },
          },
        },
      },
    },
    properties: { ...properties, head: { $ref: '#/$defs/link' } },
  };
  const state = createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  const load = {
    kind: 'load' as const,
    value: { head: { depth: 1, next: { depth: 1 } } },
  };
  const write = { path: '/p0', value: 1 };
  const reference = step(schema, step(schema, undefined, load).state, write);
  settle(state, operationInput(load));
  const outcome = settle(state, operationInput(write));
  expect(reference.error).toBeUndefined();
  expect(reference.readings.get('/p54')?.output).toBe(1);
  if (outcome.kind !== 'settled') throw new Error('Expected a settled write');
  expect(outcome.reports).toEqual([]);
  expect(outcome.published.output).toEqual(reference.readings.get('')?.output);
});
