import { expect, it } from 'vitest';

import { readFieldNodeRuntime } from '@/schema-form/__tests__/helpers/readFieldNodeRuntime';
import { FormErrorCode } from '@/schema-form/errors';

import { observeBoundaryExit } from '../fixtures/observeBoundaryExit';
import { readUnreportedExit } from '../fixtures/readUnreportedExit';
import { compareStrategyHistory } from '../step-reference/engine-readings/fixtures/strategy/compareStrategyHistory';
import { createEngine } from './engine/createEngine';
import { readDiagnostics } from './engine/readDiagnostics';
import { runBoundary } from './engine/runBoundary';
import type { ProbeForm } from './types';

/** A source whose positive writes produce a refused sibling address. */
const form: ProbeForm = {
  name: 'reported failure and transport',
  schema: {
    type: 'object',
    properties: {
      s: {
        type: 'number',
        controls: {
          inject: (value: unknown) =>
            value === 0 ? {} : { ['/missing' + String(value) + '/@']: 1 },
        },
      },
    },
  },
  data: { s: 0 },
};

it('retains an uncoded throw after a declaration report', () => {
  const engine = createEngine(form);
  expect(
    runBoundary(engine, { kind: 'load', value: form.data }, true, undefined)
      .exit,
  ).toStrictEqual({ threw: false });
  const runtime = readFieldNodeRuntime(engine.root);
  const reporter = runtime.errorReporter;
  if (!reporter) throw new Error('Expected a mounted error reporter');
  runtime.errorReporter = {
    hasConsumer: reporter.hasConsumer,
    report(record) {
      reporter.report(record);
      throw new Error('after');
    },
  };
  const { exit } = runBoundary(engine, { path: '/s', value: 1 }, false, undefined);
  const diagnostics = readDiagnostics(engine.reports);
  expect(diagnostics).toStrictEqual([
    {
      kind: FormErrorCode.InjectTargetMissing,
      members: [
        { path: '/missing1/@', schemaPath: '#/properties/s/controls/inject' },
      ],
      cause: '/missing1/@',
      sourcePath: '/s',
    },
  ]);
  expect(exit).toStrictEqual({
    threw: true,
    error: {
      code: FormErrorCode.MultipleErrors,
      errors: [
        { code: FormErrorCode.InjectTargetMissing },
        { name: 'Error', message: 'after' },
      ],
    },
  });
  expect(readUnreportedExit(exit, diagnostics)).toStrictEqual(exit);
});

it('retains the ordered codes transported from a batch', () => {
  const exits = new Map<string, ReturnType<typeof observeBoundaryExit>>();
  const report = compareStrategyHistory(
    {
      ...form,
      operations: [
        {
          kind: 'batch',
          writes: [
            { path: '/s', value: 1 },
            { path: '/s', value: 2 },
          ],
        },
      ],
      boundaries: 4,
    },
    (label, exit) => exits.set(label, exit),
  );
  expect(report.differences).toStrictEqual([]);
  const exit = exits.get('1 batch');
  expect(exit).toStrictEqual({
    threw: true,
    error: {
      code: FormErrorCode.MultipleErrors,
      errors: [
        { code: FormErrorCode.InjectTargetMissing },
        { code: FormErrorCode.InjectTargetMissing },
      ],
    },
  });
  if (!exit) throw new Error('Expected the batch transport');
  expect(readUnreportedExit(exit, [])).toStrictEqual(exit);
});

it('distinguishes throwing undefined from returning normally', () => {
  expect(observeBoundaryExit(() => {})).toStrictEqual({ threw: false });
  expect(
    observeBoundaryExit(() => {
      throw undefined;
    }),
  ).toStrictEqual({
    threw: true,
    error: { value: undefined },
  });
});
