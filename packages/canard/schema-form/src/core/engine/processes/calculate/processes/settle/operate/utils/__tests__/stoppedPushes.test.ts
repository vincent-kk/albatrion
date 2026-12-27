import { isDeepStrictEqual } from 'node:util';
import { describe, expect, it } from 'vitest';

import type { ModelAnswer } from '@/schema-form/core/engine/__tests__/fixtures/modelAnswers';

import {
  captureForm,
  listFormDifferences,
} from '../../../../../__tests__/fixtures/captureForm';
import type { OperationInput } from '../../../../../structures/contract/types/calculator';
import { operate } from '../operate';
import { createEngineState } from './fixtures/createEngineState';
import { recordInputs } from './fixtures/recordInputs';

const NUMBER = { type: 'number' };
type Form = Pick<ModelAnswer, 'schema' | 'initial' | 'steps'>;

/** Small forms whose inputs save values and functions, and rebuild outputs at more than one depth. */
const FORMS: Record<string, Form> = {
  'a formula that reads a place of a list': {
    schema: {
      type: 'object',
      properties: {
        first: { ...NUMBER, controls: { derived: '../rows/0/a' } },
        rows: {
          type: 'array',
          items: { type: 'object', properties: { a: NUMBER } },
        },
      },
    },
    initial: { rows: [{ a: 1 }] },
    steps: [{ insert: ['rows', 0, { a: 2 }] }, { remove: ['rows', 0] }],
  },
  'an object that a condition hides': {
    schema: {
      type: 'object',
      properties: {
        on: NUMBER,
        o: {
          type: 'object',
          properties: { a: { ...NUMBER, default: 3 } },
          controls: { active: '../on === 1' },
        },
      },
    },
    initial: { on: 1, o: { a: 1 } },
    steps: [{ set: ['on', 2] }, { set: ['on', 1] }],
  },
};

const STOPPED = new Error('stopped');
const push = Array.prototype.push;

/**
 * Run an input and stop it just after one `push`, when an entry is in its list and nothing written after it is.
 * @param run - Gives the form the input.
 * @param isOpen - Whether a stop would still undo the input.
 * @param stopAt - How many pushes to let pass before the one to stop after.
 * @returns Whether the input was stopped; it ends when it has fewer pushes.
 * @throws Any error but the one of the stop.
 */
function stopAfterPush(
  run: () => void,
  isOpen: () => boolean,
  stopAt: number,
): boolean {
  let left = stopAt;
  Array.prototype.push = function (this: unknown[], ...items: unknown[]) {
    const length = Reflect.apply(push, this, items);
    if (!isOpen() || left-- > 0) return length;
    Array.prototype.push = push;
    throw STOPPED;
  };
  try {
    run();
    return false;
  } catch (error) {
    if (error !== STOPPED) throw error;
    return true;
  } finally {
    Array.prototype.push = push;
  }
}

describe('an input stopped just after an entry was added to a list', () => {
  it.each(Object.entries(FORMS))(
    'leaves nothing in a form with %s',
    (name, form) => {
      const recorded = recordInputs({ name, reads: [], ...form });
      if (typeof recorded === 'string') throw new Error(recorded);
      const { compiled, context, inputs } = recorded;
      const engine = createEngineState(compiled);
      const run = (input: OperationInput) => () =>
        void operate(engine, { context, initialData: undefined }, input);
      run(inputs[0]!)();
      const left: string[] = [];
      let stops = 0;
      for (const [index, input] of inputs.slice(1).entries()) {
        for (let at = 0; ; at++) {
          const { operation } = engine.state!;
          // An operation that has closed stays, whatever stops the rest of the input.
          const isOpen = () =>
            engine.state!.operation === operation ||
            engine.state!.baselineOp <= engine.state!.operation;
          const before = captureForm(engine);
          if (!stopAfterPush(run(input), isOpen, at)) break;
          stops++;
          for (const line of listFormDifferences(
            engine,
            before,
            isDeepStrictEqual,
          ))
            left.push(
              'input ' +
                (index + 1) +
                ' stopped after push ' +
                at +
                ': ' +
                line,
            );
        }
      }
      expect(left).toEqual([]);
      expect(stops).toBeGreaterThan(20);
    },
  );
});
