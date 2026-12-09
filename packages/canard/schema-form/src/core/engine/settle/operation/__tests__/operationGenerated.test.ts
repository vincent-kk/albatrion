import { expect, it } from 'vitest';

import { annotateGeneratedSchema } from '../../../__tests__/step-reference/front-end-parity/annotateGeneratedSchema';
import { generateForm } from '../../../__tests__/step-reference/generateForm';
import { step } from '../../../__tests__/step-reference/step';
import type { TraceEvent } from '../../../__tests__/step-reference/traceTypes';
import type { State } from '../../../__tests__/step-reference/types';
import { blueprint } from '../../../blueprint';
import { operation as settle } from '../operation';
import { createSettlementState } from '../utils/state/createSettlementState';
import { compareSettlementReading } from '../../__tests__/fixtures/compareSettlementReading';
import { observeOperation } from './fixtures/observeOperation';
import { observeRuleArguments } from './fixtures/observeRuleArguments';
import { operationInput } from '../../__tests__/fixtures/operationInput';
import { withoutCallableIdentity } from '../../__tests__/fixtures/withoutCallableIdentity';

it('matches generated histories starting from each interpreter’s own source and memory', () => {
  const failures: string[] = [];
  let operationsCompared = 0;
  let contextsCompared = 0;
  const covered = {
    default: 0,
    layer: 0,
    secondLayer: 0,
    belowNull: 0,
    transient: 0,
    firstSolveFailure: 0,
    budget: 0,
    refusedPublicWrite: 0,
    load: 0,
    reset: 0,
    push: 0,
    insert: 0,
    remove: 0,
    pop: 0,
    clear: 0,
    updateItem: 0,
    context: 0,
  };
  for (let seed = 0; seed < 380; seed++) {
    const { schema, operations } = generateForm(seed);
    const observations: Parameters<typeof observeRuleArguments>[1] = [];
    const authored = observeRuleArguments(
      annotateGeneratedSchema(schema),
      observations,
    );
    const mounted = createSettlementState(blueprint(authored), {
      disableAutomaticWrites: false,
      unsetOnInactive: false,
    });
    let prior: State | undefined;
    for (const [index, { operation }] of operations.entries()) {
      try {
        const members =
          'kind' in operation && operation.kind === 'batch'
            ? operation.writes
            : [operation];
        for (const member of members) {
          const trace: TraceEvent[] = [];
          const reference = step(authored, prior, member, {}, 0, (event) =>
            trace.push(event),
          );
          const expectedArguments = observations.splice(0);
          const {
            outcome: actual,
            defaultCount,
            invoked,
            belowNull,
            transient,
          } = observeOperation(mounted, operationInput(member));
          expect(defaultCount).toBe(
            trace.filter(({ kind }) => kind === 'default').length,
          );
          expect(invoked).toEqual(
            trace.flatMap((event) =>
              event.kind === 'inject' ? [event.calls.length] : [],
            ),
          );
          compareSettlementReading(mounted, actual, reference);
          expect(withoutCallableIdentity(observations.splice(0))).toEqual(
            withoutCallableIdentity(expectedArguments),
          );
          contextsCompared += expectedArguments.length;
          prior = reference.state;
          operationsCompared++;
          covered.default += Number(defaultCount > 0);
          covered.layer += Number(invoked.length > 0);
          covered.secondLayer += Number(invoked.length > 1);
          covered.belowNull += Number(belowNull);
          covered.transient += Number(transient);
          if (actual.kind === 'settled') {
            covered.firstSolveFailure += Number(
              actual.checkpoint === 'callerOnly',
            );
            covered.budget += Number(
              actual.reports.some(({ kind }) => kind === 'budget'),
            );
            covered.refusedPublicWrite += Number(
              actual.reports.some(({ kind }) => kind === 'handlerWriteRefused'),
            );
          }
          if (
            'kind' in member &&
            member.kind !== 'setHeld' &&
            member.kind !== 'resetHeld' &&
            member.kind !== 'update'
          )
            covered[member.kind]++;
        }
      } catch (error) {
        const difference =
          error &&
          typeof error === 'object' &&
          'actual' in error &&
          'expected' in error
            ? JSON.stringify([error.actual, error.expected]).slice(0, 450)
            : '';
        failures.push(
          String(seed) +
            ' operation ' +
            String(index) +
            ' ' +
            String(error) +
            ' ' +
            difference,
        );
        break;
      }
    }
  }
  expect(failures.slice(0, 12), failures.length + ' failing histories').toEqual(
    [],
  );
  expect(operationsCompared).toBeGreaterThan(380);
  expect(contextsCompared).toBeGreaterThan(0);
  console.log(
    'SETTLEMENT_REFERENCE_CONTEXTS',
    JSON.stringify({ operationsCompared, contextsCompared, covered }),
  );
}, 120_000);

it('matches generated histories in which every third operation turns automatic writes off', () => {
  const failures: string[] = [];
  let automaticOff = 0;
  let markedWhileOff = 0;
  for (let seed = 0; seed < 120; seed++) {
    const { schema, operations } = generateForm(seed);
    const authored = annotateGeneratedSchema(schema);
    const mounted = createSettlementState(blueprint(authored), {
      disableAutomaticWrites: false,
      unsetOnInactive: false,
    });
    let prior: State | undefined;
    for (const [index, { operation }] of operations.entries()) {
      try {
        const members =
          'kind' in operation && operation.kind === 'batch'
            ? operation.writes
            : [operation];
        for (const authoredMember of members) {
          const member =
            index % 3 === 0
              ? { ...authoredMember, automatic: 'off' as const }
              : authoredMember;
          const reference = step(authored, prior, member);
          compareSettlementReading(
            mounted,
            settle(mounted, operationInput(member)),
            reference,
          );
          if (member.automatic === 'off') {
            automaticOff++;
            markedWhileOff += Number(
              reference.state.memory.marks.size >
                (prior?.memory.marks.size ?? 0),
            );
          }
          prior = reference.state;
        }
      } catch (error) {
        failures.push(String(seed) + ' operation ' + String(index) + ' ' + String(error));
        break;
      }
    }
  }
  expect(failures.slice(0, 12), failures.length + ' failing histories').toEqual(
    [],
  );
  expect(automaticOff).toBeGreaterThanOrEqual(20);
  expect(markedWhileOff).toBeGreaterThan(0);
  console.log(
    'SETTLEMENT_AUTOMATIC_OFF',
    JSON.stringify({ automaticOff, markedWhileOff }),
  );
}, 120_000);
