import { createRef } from 'react';

import { act, cleanup, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { Form, type FormHandle } from '@/schema-form/components/Form';
import { ValidationMode } from '@/schema-form/core/engine';

afterEach(cleanup);

/** Observer of the current settlement, called with the output a condition is evaluated for. */
let onGuard: ((output: unknown) => void) | undefined;

/** A validator whose `if` predicate calls the observer during settlement. */
const guardValidator = {
  compile: () => () => null,
  compileGuard: () => (output: unknown) => {
    onGuard?.(output);
    return true;
  },
};

/**
 * Expect a condition to have read a whole form at every call, and to have been called only for an output it had not
 * read: a condition keeps its answer while what it reads stays as it is.
 * @param reads - The calls of the observer, with the output each was made for.
 * @param epochs - What a reader may see: the form before the input or after it.
 */
function expectWholeReads(
  reads: { mock: { calls: unknown[][]; results: { value: unknown }[] } },
  epochs: readonly unknown[],
): void {
  expect(reads.mock.calls.length).toBeGreaterThan(0);
  for (const { value } of reads.mock.results)
    expect(epochs).toContainEqual(value);
  const outputs = reads.mock.calls.map(([output]) => output);
  for (const [index, output] of outputs.entries())
    if (index > 0) expect(output).not.toEqual(outputs[index - 1]);
}

it('D6 reads a complete before-or-after defaultValue epoch during array removal and resetSubtree', () => {
  const ref = createRef<FormHandle>();
  const removalView = render(
    <Form
      ref={ref}
      validationMode={ValidationMode.None}
      jsonSchema={{
        type: 'object',
        properties: {
          rows: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                on: { type: 'boolean' },
                note: {
                  type: 'string',
                  controls: { active: '../../0/on === true' },
                },
              },
            },
          },
        },
        if: { required: ['rows'] },
        then: {},
      }}
      validatorFactory={guardValidator}
      defaultValue={{
        rows: [
          { on: true, note: 'n0' },
          { on: false, note: 'n1' },
        ],
      }}
    >
      <span />
    </Form>,
  );
  const root = ref.current!.node!;
  const rows = root.find('/rows')!;
  if (rows.type !== 'array') throw new Error('Expected array');
  const moved = root.find('/rows/1/note')!;
  const beforeRemove = [root.defaultValue, moved.defaultValue];
  const removalReads = vi.fn((_: unknown) => [root.defaultValue, moved.defaultValue]);
  onGuard = removalReads;
  act(() => rows.remove(0));
  onGuard = undefined;
  const afterRemove = [root.defaultValue, moved.defaultValue];
  expectWholeReads(removalReads, [beforeRemove, afterRemove]);

  removalView.unmount();
  const resetRef = createRef<FormHandle>();
  render(
    <Form
      ref={resetRef}
      validationMode={ValidationMode.None}
      jsonSchema={{
        type: 'object',
        properties: {
          rows: { type: 'array', items: { type: 'string' } },
          note: {
            type: 'string',
            controls: { active: '../rows/0 === "live"' },
          },
        },
        if: { required: ['rows'] },
        then: {},
      }}
      validatorFactory={guardValidator}
      defaultValue={{ rows: [], note: 'loaded' }}
    >
      <span />
    </Form>,
  );
  const resetRoot = resetRef.current!.node!;
  const resetRows = resetRoot.find('/rows')!;
  act(() => resetRows.setValue(['live']));
  const departing = resetRoot.find('/note')!;
  const beforeReset = [resetRoot.defaultValue, departing.defaultValue];
  const resetReads = vi.fn((_: unknown) => [
    resetRoot.defaultValue,
    departing.defaultValue,
  ]);
  onGuard = resetReads;
  act(() => resetRows.resetSubtree());
  onGuard = undefined;
  const afterReset = [resetRoot.defaultValue, departing.defaultValue];
  expectWholeReads(resetReads, [beforeReset, afterReset]);
});

it('D7 reads a complete before-or-after watchValues epoch during a oneOf branch switch', () => {
  const ref = createRef<FormHandle>();
  render(
    <Form
      ref={ref}
      validationMode={ValidationMode.None}
      jsonSchema={{
        type: 'object',
        properties: {
          kind: { type: 'string' },
          watcher: {
            type: 'string',
            controls: { watch: ['../kind', '../leaving', '../arriving'] },
          },
        },
        oneOf: [
          {
            controls: { active: './kind === "s"' },
            properties: { leaving: { type: 'string' } },
          },
          {
            controls: { active: './kind === "n"' },
            properties: { arriving: { type: 'number' } },
          },
        ],
        if: { required: ['kind'] },
        then: {},
      }}
      validatorFactory={guardValidator}
      defaultValue={{ kind: 's', leaving: 'before' }}
    >
      <span />
    </Form>,
  );
  const root = ref.current!.node!;
  const watcher = root.find('/watcher')!;
  const before = watcher.watchValues;
  expect(before).toEqual(['s', 'before', undefined]);
  const reads = vi.fn(() => watcher.watchValues);
  onGuard = reads;
  act(() => root.setValue({ kind: 'n', arriving: 42 }));
  onGuard = undefined;
  const after = watcher.watchValues;
  expect(after).toEqual(['n', undefined, 42]);
  expect(reads).toHaveBeenCalledOnce();
  expect([before, after]).toContainEqual(reads.mock.results[0].value);
});
