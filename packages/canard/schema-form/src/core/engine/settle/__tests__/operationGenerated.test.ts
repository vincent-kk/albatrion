import { expect, it } from 'vitest';

import { annotateGeneratedSchema } from '../../__tests__/step-reference/front-end-parity/annotateGeneratedSchema';
import { generateForm } from '../../__tests__/step-reference/generateForm';
import { step } from '../../__tests__/step-reference/step';
import type { State } from '../../__tests__/step-reference/types';
import { blueprint } from '../../blueprint';
import { settle } from '../settle';
import { createSettlementState } from '../utils/operation/createSettlementState';
import { compareSettlementReading } from './fixtures/compareSettlementReading';
import { observeRuleArguments } from './fixtures/observeRuleArguments';
import { operationInput } from './fixtures/operationInput';
import { withoutCallableIdentity } from './fixtures/withoutCallableIdentity';

it('matches generated histories starting from each interpreter’s own source and memory', () => {
  const failures: string[] = [];
  let operationsCompared = 0;
  let contextsCompared = 0;
  for (let seed = 0; seed < 380; seed++) {
    const { schema, operations } = generateForm(seed);
    const observations: Parameters<typeof observeRuleArguments>[1] = [];
    const authored = observeRuleArguments(
      annotateGeneratedSchema(schema),
      observations,
    );
    const mounted = createSettlementState(
      blueprint(authored, {
        bindUnionChildren: true,
        deferRecursiveShape: true,
      }),
      { disableAutomaticWrites: false, unsetOnInactive: false },
    );
    let prior: State | undefined;
    for (const [index, { operation }] of operations.entries()) {
      try {
        const members =
          'kind' in operation && operation.kind === 'batch'
            ? operation.writes
            : [operation];
        for (const member of members) {
          const reference = step(authored, prior, member, {
            neverLiveReactionWrites: 'kept',
          });
          const expectedArguments = observations.splice(0);
          const actual = settle(mounted, operationInput(member));
          compareSettlementReading(mounted, actual, reference);
          expect(withoutCallableIdentity(observations.splice(0))).toEqual(
            withoutCallableIdentity(expectedArguments),
          );
          contextsCompared += expectedArguments.length;
          prior = reference.state;
          operationsCompared++;
        }
      } catch (error) {
        const difference =
          error &&
          typeof error === 'object' &&
          'actual' in error &&
          'expected' in error
            ? JSON.stringify([error.actual, error.expected])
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
  expect(failures).toEqual([]);
  expect(operationsCompared).toBeGreaterThan(380);
  expect(contextsCompared).toBeGreaterThan(0);
  console.log(
    'SETTLEMENT_REFERENCE_CONTEXTS',
    JSON.stringify({ operationsCompared, contextsCompared }),
  );
});
