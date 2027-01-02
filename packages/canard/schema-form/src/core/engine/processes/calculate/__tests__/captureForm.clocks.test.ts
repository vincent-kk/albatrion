import { isDeepStrictEqual } from 'node:util';
import { describe, expect, it } from 'vitest';

import { operate } from '../processes/settle/operate/utils/operate';
import { GATE } from '../structures/graph/constants/occurrenceKinds';
import type { State } from '../structures/state/types/state';
import { captureForm, listFormDifferences } from './fixtures/captureForm';
import {
  type OpenedForm,
  findOccurrence,
  openCapturedForm,
} from './fixtures/openCapturedForm';

/** Give the counters what an undone input leaves of them. */
const advance = ({ state }: OpenedForm): void => {
  state.operation++;
  state.baselineOp = state.operation + 1;
  state.revision += 9;
  state.observation += 3;
  state.containerRevision += 2;
};
const readFormula = (form: OpenedForm): number =>
  findOccurrence(form, (id) =>
    Boolean(form.state.template[id]!.formula[form.state.local[id]!]),
  );
const readGate = (form: OpenedForm): number =>
  findOccurrence(form, (id) => form.state.kind[id] === GATE);

/** List what the check finds after an undone input that left something. */
const listLeft = (leave: (form: OpenedForm) => void): string[] => {
  const form = openCapturedForm();
  const before = captureForm(form);
  advance(form);
  leave(form);
  return listFormDifferences(form, before, isDeepStrictEqual);
};

/** Each clock is the one `enqueue` compares the stamp of such a reader with. */
describe('a stamp of an undone input', () => {
  it.each([
    ['a formula', 'observation', readFormula],
    ['a condition', 'revision', readGate],
  ] as const)('may stay on %s with a value of its %s', (_, clock, read) => {
    const leave = (form: OpenedForm): void => {
      form.state.queuedAt[read(form)] = form.state[clock];
    };
    expect(listLeft(leave)).toEqual([]);
  });

  it.each([
    ['a formula', 'observation', readFormula],
    ['a condition', 'revision', readGate],
  ] as const)(
    'is named on %s when it is the next value of its %s',
    (_, clock, read) => {
      const leave = (form: OpenedForm): void => {
        // The other clock stands past it, as after an input of many steps.
        form.state.revision += 20;
        form.state.observation += clock === 'revision' ? 40 : 0;
        form.state.queuedAt[read(form)] = form.state[clock] + 1;
      };
      expect(listLeft(leave)).toEqual([
        expect.stringMatching(/^queuedAt\[\d+\]$/),
      ]);
    },
  );

  /** Why the clock matters: the input after the undone one passes the formula over. */
  it('would let the next input skip the formula', () => {
    const form = openCapturedForm();
    advance(form);
    form.state.queuedAt[readFormula(form)] = form.state.observation + 1;
    const read = () => (form.readings.get(0)!.output as { next: number }).next;
    expect(read()).toBe(2);
    operate(
      form,
      { context: undefined, initialData: undefined },
      {
        kind: 'write',
        target: { segments: ['on'] },
        mode: 'replace',
        origin: 'call',
        value: 5,
      },
    );
    expect(read()).toBe(2);
  });
});

it.each([
  'operation',
  'revision',
  'observation',
  'containerRevision',
] as const)('names a counter that went back: %s', (name) => {
  const leave = ({ state }: OpenedForm): void => {
    const counters: Pick<State, typeof name> = state;
    counters[name] = 0;
    // An input that turned the operation back would turn its baseline back with it.
    state.baselineOp = state.operation + 1;
  };
  expect(listLeft(leave)).toEqual(['state.' + name]);
});

it('names a baseline that is not the operation to come', () => {
  const leave = ({ state }: OpenedForm): void => void state.baselineOp--;
  expect(listLeft(leave)).toEqual(['state.baselineOp']);
});
